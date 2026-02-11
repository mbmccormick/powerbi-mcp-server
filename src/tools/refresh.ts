import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { PowerBIClient } from "../powerbi-client.js";

export function configureRefreshTools(
  server: McpServer,
  client: PowerBIClient
) {
  server.tool(
    "refresh_dataset",
    "Trigger a refresh of a Power BI dataset (semantic model).",
    {
      datasetId: z.string().describe("The dataset (semantic model) ID."),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
    },
    async ({ datasetId, workspaceId }) => {
      try {
        await client.refreshDataset(datasetId, workspaceId);

        return {
          content: [
            {
              type: "text" as const,
              text: "Dataset refresh triggered successfully.",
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
              text: `Error triggering dataset refresh: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool(
    "get_refresh_history",
    "Get the refresh history for a Power BI dataset (semantic model).",
    {
      datasetId: z.string().describe("The dataset (semantic model) ID."),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
      top: z
        .number()
        .optional()
        .describe("Number of refresh entries to return. Defaults to 10."),
    },
    async ({ datasetId, workspaceId, top }) => {
      try {
        const history = await client.getRefreshHistory(
          datasetId,
          workspaceId,
          top ?? 10
        );

        if (!history || history.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: "No refresh history found.",
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(history, null, 2),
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
              text: `Error getting refresh history: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
