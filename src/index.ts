#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

import { createAuthenticator } from "./auth.js";
import { logger } from "./logger.js";
import { PowerBIClient } from "./powerbi-client.js";
import { configureAllTools } from "./tools.js";

const VERSION = "0.1.0";

const argv = yargs(hideBin(process.argv))
  .scriptName("mcp-server-powerbi")
  .usage("Usage: $0 [options]")
  .version(VERSION)
  .option("authentication", {
    alias: "a",
    describe: "Type of authentication to use",
    type: "string",
    choices: ["interactive", "azcli", "env"],
    default: "interactive",
  })
  .option("tenant", {
    alias: "t",
    describe:
      "Azure tenant ID (optional, for single-tenant or B2B scenarios)",
    type: "string",
  })
  .help()
  .parseSync();

async function main() {
  logger.info("Starting Power BI MCP Server", {
    authentication: argv.authentication,
    tenant: argv.tenant,
    version: VERSION,
  });

  const server = new McpServer({
    name: "Power BI MCP Server",
    version: VERSION,
  });

  const authenticator = createAuthenticator(
    argv.authentication,
    argv.tenant
  );

  const client = new PowerBIClient(authenticator);
  configureAllTools(server, client);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  logger.info("Power BI MCP Server connected and ready");
}

main().catch((error) => {
  logger.error("Fatal error in main():", error);
  process.exit(1);
});
