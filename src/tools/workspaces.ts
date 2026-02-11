import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { PowerBIClient } from "../powerbi-client.js";

export function configureWorkspaceTools(
  server: McpServer,
  client: PowerBIClient
) {
  server.tool(
    "list_workspaces",
    "List all Power BI workspaces the authenticated user has access to.",
    {},
    async () => {
      try {
        const workspaces = await client.listWorkspaces();

        if (!workspaces || workspaces.length === 0) {
          return {
            content: [{ type: "text" as const, text: "No workspaces found." }],
          };
        }

        const summary = workspaces.map((ws) => ({
          id: ws.id,
          name: ws.name,
          type: ws.type,
          state: ws.state,
        }));

        return {
          content: [
            { type: "text" as const, text: JSON.stringify(summary, null, 2) },
          ],
        };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return {
          content: [
            {
              type: "text" as const,
              text: `Error listing workspaces: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool(
    "list_datasets",
    "List Power BI datasets (semantic models) in a workspace, or in 'My Workspace' if no workspace is specified.",
    {
      workspaceId: z
        .string()
        .optional()
        .describe(
          "The workspace (group) ID. If omitted, lists datasets in 'My Workspace'."
        ),
    },
    async ({ workspaceId }) => {
      try {
        const datasets = await client.listDatasets(workspaceId);

        if (!datasets || datasets.length === 0) {
          return {
            content: [{ type: "text" as const, text: "No datasets found." }],
          };
        }

        const summary = datasets.map((ds) => ({
          id: ds.id,
          name: ds.name,
          isRefreshable: ds.isRefreshable,
          configuredBy: ds.configuredBy,
        }));

        return {
          content: [
            { type: "text" as const, text: JSON.stringify(summary, null, 2) },
          ],
        };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return {
          content: [
            { type: "text" as const, text: `Error listing datasets: ${msg}` },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool(
    "get_dataset",
    "Get detailed information about a specific Power BI dataset (semantic model).",
    {
      datasetId: z.string().describe("The dataset (semantic model) ID."),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
    },
    async ({ datasetId, workspaceId }) => {
      try {
        const dataset = await client.getDataset(datasetId, workspaceId);

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(dataset, null, 2),
            },
          ],
        };
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Unknown error occurred";
        return {
          content: [
            {
              type: "text" as const,
              text: `Error getting dataset: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
