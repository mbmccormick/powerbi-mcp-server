import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PowerBIClient } from "./powerbi-client.js";
import { configureWorkspaceTools } from "./tools/workspaces.js";
import { configureQueryTools } from "./tools/queries.js";
import { configureRefreshTools } from "./tools/refresh.js";

export function configureAllTools(
  server: McpServer,
  client: PowerBIClient
) {
  configureWorkspaceTools(server, client);
  configureQueryTools(server, client);
  configureRefreshTools(server, client);
}
