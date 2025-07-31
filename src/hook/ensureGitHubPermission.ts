import { Octokit } from "@octokit/core";
import { createOAuthUserAuth } from "@octokit/auth-app";

async function main() {
  const APP_MANAGER_ROLE_ID = 33679;
  const ORG = "azarashi2931-home";
  const CLIENT_ID = "1234567890abcdef1234";
  const CLIENT_SECRET = process.env.GITHUB_APP_CLIENT_SECRET;

  const userOctokit = new Octokit({
    authStrategy: createOAuthUserAuth,
    auth: {
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      clientType: "github-app",
      code: "code123",
      // optional
      state: "state123",
      redirectUrl: "https://acme-inc.com/login",
    },
  });

  const res = await ensureOrgAppManagementPermissionForAuthenticatedUser(
    userOctokit,
    {
      org: ORG,
      app_manager_role_id: APP_MANAGER_ROLE_ID,
    } satisfies ConfigClaim,
  );

  console.log(res);
}

type ConfigClaim = {
  org: string;
  app_manager_role_id: number;
};

export async function ensureOrgAppManagementPermissionForAuthenticatedUser(
  octokit: Octokit,
  config: ConfigClaim,
): Promise<boolean> {
  const orgMembershipResponse = await octokit.request(
    "GET /user/memberships/orgs/{org}",
    {
      org: config.org,
      headers: {
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  const orgRoleAssignmentResponse = await octokit.request(
    "GET /orgs/{org}/organization-roles/{role_id}/users",
    {
      org: config.org,
      role_id: config.app_manager_role_id,
      headers: {
        "X-GitHub-Api-Version": "2022-11-28",
      },
    },
  );

  const isAdmin = orgMembershipResponse.data.role === "admin";
  const isAppManager = orgRoleAssignmentResponse.data.some(
    (value) => value.id === orgMembershipResponse.data.user?.id,
  );

  return isAdmin || isAppManager;
}
