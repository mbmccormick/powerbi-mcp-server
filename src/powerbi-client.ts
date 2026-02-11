import { logger } from "./logger.js";

const POWER_BI_API_BASE = "https://api.powerbi.com/v1.0/myorg";

export interface PowerBIWorkspace {
  id: string;
  name: string;
  isReadOnly: boolean;
  isOnDedicatedCapacity: boolean;
  type: string;
  state: string;
}

export interface PowerBIDataset {
  id: string;
  name: string;
  webUrl: string;
  isRefreshable: boolean;
  isEffectiveIdentityRequired: boolean;
  isEffectiveIdentityRolesRequired: boolean;
  targetStorageMode: string;
  configuredBy: string;
}

export interface PowerBITable {
  name: string;
  columns: PowerBIColumn[];
  measures: PowerBIMeasure[];
  rows: number;
  isHidden: boolean;
}

export interface PowerBIColumn {
  name: string;
  dataType: string;
  isHidden: boolean;
}

export interface PowerBIMeasure {
  name: string;
  expression: string;
  isHidden: boolean;
}

export interface DaxQueryResult {
  results: Array<{
    tables: Array<{
      rows: Record<string, unknown>[];
    }>;
  }>;
}

export class PowerBIClient {
  constructor(private tokenProvider: () => Promise<string>) {}

  private async request<T>(path: string, options?: RequestInit): Promise<T> {
    const token = await this.tokenProvider();
    const url = `${POWER_BI_API_BASE}${path}`;
    logger.debug(`Power BI API: ${options?.method ?? "GET"} ${url}`);

    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      logger.error(`Power BI API error: ${response.status} ${response.statusText} - ${errorBody}`);
      throw new Error(
        `Power BI API error (${response.status}): ${response.statusText}\n${errorBody}`
      );
    }

    return response.json() as Promise<T>;
  }

  async listWorkspaces(): Promise<PowerBIWorkspace[]> {
    const result = await this.request<{ value: PowerBIWorkspace[] }>("/groups");
    return result.value;
  }

  async listDatasets(workspaceId?: string): Promise<PowerBIDataset[]> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets`
      : "/datasets";
    const result = await this.request<{ value: PowerBIDataset[] }>(path);
    return result.value;
  }

  async getDataset(datasetId: string, workspaceId?: string): Promise<PowerBIDataset> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets/${datasetId}`
      : `/datasets/${datasetId}`;
    return this.request<PowerBIDataset>(path);
  }

  async getTables(datasetId: string, workspaceId?: string): Promise<PowerBITable[]> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets/${datasetId}/tables`
      : `/datasets/${datasetId}/tables`;
    const result = await this.request<{ value: PowerBITable[] }>(path);
    return result.value;
  }

  async executeDaxQuery(
    datasetId: string,
    daxQuery: string,
    workspaceId?: string
  ): Promise<DaxQueryResult> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets/${datasetId}/executeQueries`
      : `/datasets/${datasetId}/executeQueries`;

    return this.request<DaxQueryResult>(path, {
      method: "POST",
      body: JSON.stringify({
        queries: [{ query: daxQuery }],
        serializerSettings: {
          includeNulls: true,
        },
      }),
    });
  }

  async refreshDataset(datasetId: string, workspaceId?: string): Promise<void> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets/${datasetId}/refreshes`
      : `/datasets/${datasetId}/refreshes`;

    const token = await this.tokenProvider();
    const url = `${POWER_BI_API_BASE}${path}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(
        `Power BI API error (${response.status}): ${response.statusText}\n${errorBody}`
      );
    }
  }

  async getRefreshHistory(
    datasetId: string,
    workspaceId?: string,
    top?: number
  ): Promise<unknown[]> {
    const path = workspaceId
      ? `/groups/${workspaceId}/datasets/${datasetId}/refreshes`
      : `/datasets/${datasetId}/refreshes`;
    const query = top ? `?$top=${top}` : "";
    const result = await this.request<{ value: unknown[] }>(`${path}${query}`);
    return result.value;
  }
}
