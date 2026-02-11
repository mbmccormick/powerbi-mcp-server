import {
  AzureCliCredential,
  ChainedTokenCredential,
  DefaultAzureCredential,
  TokenCredential,
} from "@azure/identity";
import {
  AccountInfo,
  AuthenticationResult,
  PublicClientApplication,
} from "@azure/msal-node";
import open from "open";
import { logger } from "./logger.js";

const POWER_BI_SCOPES = [
  "https://analysis.windows.net/powerbi/api/.default",
];

// Microsoft first-party client ID for developer tools (same pattern as ADO MCP)
const DEFAULT_CLIENT_ID = "1950a258-227b-4e31-a9cf-717495945fc2";

class OAuthAuthenticator {
  private accountId: AccountInfo | null;
  private publicClientApp: PublicClientApplication;

  constructor(tenantId?: string) {
    this.accountId = null;

    const authority = tenantId
      ? `https://login.microsoftonline.com/${tenantId}`
      : "https://login.microsoftonline.com/common";

    logger.debug(`OAuthAuthenticator: Using authority ${authority}`);

    this.publicClientApp = new PublicClientApplication({
      auth: {
        clientId: DEFAULT_CLIENT_ID,
        authority,
      },
    });
  }

  public async getToken(): Promise<string> {
    let authResult: AuthenticationResult | null = null;

    if (this.accountId) {
      try {
        authResult = await this.publicClientApp.acquireTokenSilent({
          scopes: POWER_BI_SCOPES,
          account: this.accountId,
        });
        logger.debug("OAuthAuthenticator: Acquired token silently");
      } catch {
        logger.debug("OAuthAuthenticator: Silent acquisition failed, falling back to interactive");
        authResult = null;
      }
    }

    if (!authResult) {
      logger.debug("OAuthAuthenticator: Starting interactive authentication");
      authResult = await this.publicClientApp.acquireTokenInteractive({
        scopes: POWER_BI_SCOPES,
        openBrowser: async (url) => {
          logger.debug("OAuthAuthenticator: Opening browser for authentication");
          await open(url);
        },
      });
      this.accountId = authResult.account;
      logger.debug("OAuthAuthenticator: Interactive authentication successful");
    }

    if (!authResult.accessToken) {
      throw new Error("Failed to obtain Power BI access token.");
    }

    return authResult.accessToken;
  }
}

export function createAuthenticator(
  type: string,
  tenantId?: string
): () => Promise<string> {
  logger.debug(`Creating authenticator: type=${type}, tenantId=${tenantId ?? "none"}`);

  switch (type) {
    case "azcli":
    case "env": {
      if (type !== "env") {
        process.env.AZURE_TOKEN_CREDENTIALS = "dev";
      }
      let credential: TokenCredential = new DefaultAzureCredential();
      if (tenantId) {
        const azureCliCredential = new AzureCliCredential({ tenantId });
        credential = new ChainedTokenCredential(azureCliCredential, credential);
      }
      return async () => {
        const result = await credential.getToken(POWER_BI_SCOPES);
        if (!result) {
          throw new Error(
            "Failed to obtain Power BI token. Ensure you are logged in via Azure CLI (`az login`) or use interactive authentication."
          );
        }
        logger.debug(`${type}: Token obtained successfully`);
        return result.token;
      };
    }

    default: {
      // Interactive OAuth via browser
      const authenticator = new OAuthAuthenticator(tenantId);
      return () => authenticator.getToken();
    }
  }
}
