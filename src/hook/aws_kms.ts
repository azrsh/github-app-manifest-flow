import { KeyManagementServiceClient } from "@google-cloud/kms";
import { KMSClient, GetParametersForImportCommand } from "@aws-sdk/client-kms";
import { Octokit } from "@octokit/core";
import * as crypto from "crypto";

type Config = {
  projectId: string;
  locationId: string;
  keyRingId: string;
};

async function main() {
  const octokit = new Octokit({});

  const response = await octokit.request(
    "POST /app-manifests/{code}/conversions",
    {
      code: "CODE",
      headers: {
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  const appId = response.data.id;

  const pem = response.data.pem;
  importKey(null, pem, `github-app-${appId}`);
}

function convertPkcs1PemToPkcs8Der(pkcs1PrivateKey: string): Buffer {
  return crypto.createPrivateKey(pkcs1PrivateKey).export({
    type: "pkcs8",
    format: "der",
  });
}

async function importKey(
  config: Config,
  privateKeyPem: string,
  cryptoKeyId: string,
) {
  const pkcs8 = convertPkcs1PemToPkcs8Der(privateKeyPem);

  const importJobId = `${cryptoKeyId}-${Date.now()}`;

  const client = new KMSClient(config);

  const keyRingName = client.keyRingPath(
    config.projectId,
    config.locationId,
    config.keyRingId,
  );
  const cryptoKeyName = client.cryptoKeyPath(
    config.projectId,
    config.locationId,
    config.keyRingId,
    cryptoKeyId,
  );

  const key = await createKeyForImport(client, keyRingName, cryptoKeyId);
  const keyVersion = await wrapAndImportKey(
    client,
    keyRingName,
    importJobId,
    cryptoKeyName,
    pkcs8,
  );
}

async function createKeyForImport(
  client: KeyManagementServiceClient,
  keyRingName: string,
  id: string,
) {
  const [key] = await client.createCryptoKey({
    parent: keyRingName,
    cryptoKeyId: id,
    cryptoKey: {
      purpose: "ASYMMETRIC_SIGN",
      versionTemplate: {
        // Based on GitHub's specification for RSA keys of GitHub App.
        algorithm: "RSA_SIGN_PKCS1_2048_SHA256",
        protectionLevel: "SOFTWARE",
      },
      // Optional: ensure that only imported versions may be added to this key.
      importOnly: true,
    },
    // Do not allow KMS to generate an initial version of this key.
    skipInitialVersionCreation: true,
  });

  return key;
}

async function wrapAndImportKey(
  client: KMSClient,
  keyRingName: string,
  importJobId: string,
  cryptoKeyName: string,
  targetKey: Buffer,
) {
  const input = {
    KeyId: "STRING_VALUE", // required
    WrappingAlgorithm: "RSA_AES_KEY_WRAP_SHA_256",
    WrappingKeySpec: "RSA_4096", // required
  };
  const command = new GetParametersForImportCommand(input);
  const response = await client.send(command);

  const importPublicKey = response.PublicKey;
  if (!importPublicKey) {
    throw new Error("Import public key not found.");
  }

  // Generate a 32-byte (= 256-bit) AES symmetric encryption key
  const aesKey = await new Promise<crypto.KeyObject>((resolve, reject) =>
    crypto.generateKey("aes", { length: 256 }, (err, key) => {
      if (err) {
        reject(err);
      } else {
        resolve(key);
      }
    }),
  );

  // RFC 5649 specifies that the AES key should be initialized with a constant IV `A65959A6`.
  const rfc5649Cipher = crypto.createCipheriv(
    "id-aes256-wrap-pad",
    aesKey,
    "A65959A6",
  );
  const wrappedTargetKey = Buffer.concat([
    rfc5649Cipher.update(targetKey),
    rfc5649Cipher.final(),
  ]);

  // Wrap the target key using the import job key
  const wrappedAesKey = crypto.publicEncrypt(
    {
      key: Buffer.from(importPublicKey),
      oaepHash: "sha256",
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    },
    aesKey.export(),
  );

  // Import the target key version
  const [version] = await client.importCryptoKeyVersion({
    parent: cryptoKeyName,
    importJob: importJob.name,
    algorithm: "RSA_SIGN_PKCS1_3072_SHA256",
    wrappedKey: wrappedTargetKey,
  });

  console.log(`Imported key version: ${version.name}`);
  return version;
}
