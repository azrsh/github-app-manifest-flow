import { KeyManagementServiceClient } from "@google-cloud/kms";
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

  const client = new KeyManagementServiceClient();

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
  client: KeyManagementServiceClient,
  keyRingName: string,
  importJobId: string,
  cryptoKeyName: string,
  targetKey: Buffer,
) {
  const [importJob] = await client.createImportJob({
    parent: keyRingName,
    importJobId: importJobId,
    importJob: {
      protectionLevel: "SOFTWARE",
      importMethod: "RSA_OAEP_3072_SHA256",
    },
  });

  const importJobPublicKey = importJob.publicKey;
  if (!importJobPublicKey || !importJobPublicKey.pem) {
    throw new Error("Import job public key not found.");
  }

  // Wrap the target key using the import job key
  const wrappedTargetKey = crypto.publicEncrypt(
    {
      key: importJobPublicKey.pem,
      oaepHash: "sha256",
      padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
    },
    targetKey,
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
