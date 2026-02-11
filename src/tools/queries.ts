import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { PowerBIClient } from "../powerbi-client.js";

export function configureQueryTools(
  server: McpServer,
  client: PowerBIClient
) {
  server.tool(
    "execute_dax_query",
    `Execute a DAX query against a Power BI dataset (semantic model) and return the results.

Use this tool to query data from Power BI semantic models using DAX (Data Analysis Expressions).
The query must be a valid EVALUATE statement.

Examples:
  - EVALUATE SUMMARIZECOLUMNS('Date'[Year], "Total Sales", SUM('Sales'[Amount]))
  - EVALUATE TOPN(10, 'Products', 'Products'[Revenue], DESC)
  - EVALUATE ROW("Total", CALCULATE(SUM('Sales'[Amount])))`,
    {
      datasetId: z.string().describe("The dataset (semantic model) ID to query."),
      query: z
        .string()
        .describe(
          "The DAX query to execute. Must be a valid EVALUATE statement."
        ),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
    },
    async ({ datasetId, query, workspaceId }) => {
      try {
        const result = await client.executeDaxQuery(
          datasetId,
          query,
          workspaceId
        );

        // Format the results into a readable table
        const tables = result.results?.flatMap((r) => r.tables) ?? [];
        const allRows = tables.flatMap((t) => t.rows);

        if (allRows.length === 0) {
          return {
            content: [
              { type: "text" as const, text: "Query returned no results." },
            ],
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                { rowCount: allRows.length, rows: allRows },
                null,
                2
              ),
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
              text: `Error executing DAX query: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool(
    "get_tables",
    "List tables in a Power BI push dataset via the REST API. NOTE: This only works for push datasets. For regular semantic models, use the discover_model tool instead.",
    {
      datasetId: z.string().describe("The dataset (semantic model) ID."),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
    },
    async ({ datasetId, workspaceId }) => {
      try {
        const tables = await client.getTables(datasetId, workspaceId);

        if (!tables || tables.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: "No tables found in this dataset.",
              },
            ],
          };
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(tables, null, 2),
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
              text: `Error getting tables: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  server.tool(
    "discover_model",
    `Discover the schema of a Power BI semantic model using INFO.VIEW DAX functions.
Returns tables, columns, measures, and relationships to help you understand the data model
before writing DAX queries. Always call this tool first before writing DAX queries against a model.`,
    {
      datasetId: z.string().describe("The dataset (semantic model) ID."),
      workspaceId: z
        .string()
        .optional()
        .describe("The workspace (group) ID. Omit for 'My Workspace'."),
      includeRelationships: z
        .boolean()
        .optional()
        .describe("Also return relationships between tables. Defaults to false."),
    },
    async ({ datasetId, workspaceId, includeRelationships }) => {
      try {
        // Query columns via INFO.VIEW (newer, supported API)
        const columnsResult = await client.executeDaxQuery(
          datasetId,
          `EVALUATE INFO.VIEW.COLUMNS()`,
          workspaceId
        );

        // Query measures via INFO.VIEW
        const measuresResult = await client.executeDaxQuery(
          datasetId,
          `EVALUATE INFO.VIEW.MEASURES()`,
          workspaceId
        );

        const columnRows =
          columnsResult.results?.flatMap((r) => r.tables.flatMap((t) => t.rows)) ?? [];
        const measureRows =
          measuresResult.results?.flatMap((r) => r.tables.flatMap((t) => t.rows)) ?? [];

        // Group by table
        const schema: Record<string, { columns: unknown[]; measures: unknown[] }> = {};
        for (const col of columnRows) {
          const tableName = (col["[TableName]"] ?? col["[Table]"]) as string;
          if (!tableName) continue;
          if (!schema[tableName]) {
            schema[tableName] = { columns: [], measures: [] };
          }
          schema[tableName].columns.push({
            name: col["[Name]"] ?? col["[ExplicitName]"] ?? col["[Column]"],
            dataType: col["[DataType]"],
            isHidden: col["[IsHidden]"],
          });
        }
        for (const m of measureRows) {
          const tableName = (m["[TableName]"] ?? m["[Table]"]) as string;
          if (!tableName) continue;
          if (!schema[tableName]) {
            schema[tableName] = { columns: [], measures: [] };
          }
          schema[tableName].measures.push({
            name: m["[Name]"] ?? m["[Measure]"],
            expression: m["[Expression]"],
            dataType: m["[DataType]"],
          });
        }

        const result: Record<string, unknown> = { schema };

        // Optionally include relationships
        if (includeRelationships) {
          try {
            const relResult = await client.executeDaxQuery(
              datasetId,
              `EVALUATE INFO.VIEW.RELATIONSHIPS()`,
              workspaceId
            );
            const relRows =
              relResult.results?.flatMap((r) => r.tables.flatMap((t) => t.rows)) ?? [];
            result.relationships = relRows;
          } catch {
            result.relationships = "Unable to retrieve relationships.";
          }
        }

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(result, null, 2),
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
              text: `Error discovering model schema: ${msg}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
