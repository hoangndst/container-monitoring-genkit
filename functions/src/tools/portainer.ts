import { z } from "zod";
import { ai } from "../config/ai";
import { PortainerConfig, getPortainerConfig } from "../config/portainerConfig";

export class PortainerClient {
  private host: string;
  private apiKey: string;

  constructor(config: PortainerConfig) {
    this.host = config.domain.replace(/\/+$/, "");
    this.apiKey = config.token.trim();
  }

  private async makeRequest(endpoint: string): Promise<any> {
    const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${this.host}${normalizedEndpoint}`;

    try {
      const response = await fetch(url, {
        headers: {
          "X-API-Key": this.apiKey,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();

        if (response.status === 401 || response.status === 403) {
          console.error(`[PortainerClient] Authentication failed: ${endpoint}, Status: ${response.status}`);
          throw new Error(`AUTHENTICATION_ERROR: Portainer API authentication failed. Please check your Portainer domain and API token in settings. Status: ${response.status}`);
        }

        if (response.status === 404) {
          throw new Error(`NOT_FOUND_ERROR: Resource not found. Status: ${response.status}`);
        }

        console.error(`[PortainerClient] API Error: ${endpoint}, Status: ${response.status}, Response: ${errorText.substring(0, 200)}`);
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      if (error instanceof Error && (error.message.includes("AUTHENTICATION_ERROR") || error.message.includes("NOT_FOUND_ERROR"))) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        console.error(`[PortainerClient] Network error: Cannot connect to ${this.host}`);
        throw new Error(`NETWORK_ERROR: Cannot connect to Portainer server at ${this.host}. Please check your Portainer domain configuration and network connection.`);
      }

      console.error(`[PortainerClient] Request error: ${endpoint}`, error);
      throw error;
    }
  }

  async getContainers(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/containers/json`);
  }

  async getContainer(endpointId: string, containerId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/containers/${containerId}/json`);
  }

  async getContainerStats(endpointId: string, containerId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/containers/${containerId}/stats?stream=false`);
  }

  async getVolumes(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/volumes`);
  }

  async getVolume(endpointId: string, volumeName: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/volumes/${volumeName}`);
  }

  async getNetworks(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/networks`);
  }

  async getNetwork(endpointId: string, networkId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/networks/${networkId}`);
  }

  async getImages(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/images/json`);
  }

  async getImage(endpointId: string, imageId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/images/${imageId}/json`);
  }

  // @ts-expect-error - Reserved for future use
  private async _makePostRequest(endpoint: string, body?: any): Promise<any> {
    try {
      const response = await fetch(`${this.host}${endpoint}`, {
        method: "POST",
        headers: {
          "X-API-Key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Portainer API Error (POST ${endpoint}):`, errorText);
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : {};
    } catch (error) {
      console.error(`Error posting to ${endpoint}:`, error);
      throw error;
    }
  }

  // @ts-expect-error - Reserved for future use
  private async _makeDeleteRequest(endpoint: string): Promise<any> {
    try {
      const response = await fetch(`${this.host}${endpoint}`, {
        method: "DELETE",
        headers: {
          "X-API-Key": this.apiKey,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Portainer API Error (DELETE ${endpoint}):`, errorText);
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : {};
    } catch (error) {
      console.error(`Error deleting ${endpoint}:`, error);
      throw error;
    }
  }
}

function formatToolError(error: unknown): string {
  const errorMsg = error instanceof Error ? error.message : String(error);

  if (errorMsg.includes("AUTHENTICATION_ERROR")) {
    return "ERROR: Portainer authentication failed. The user needs to check their Portainer domain and API token configuration in the app settings.";
  }
  if (errorMsg.includes("NETWORK_ERROR")) {
    return "ERROR: Cannot connect to Portainer server. The user needs to check their Portainer domain configuration and network connection.";
  }
  return `Error: ${errorMsg}`;
}

async function getClientForUser(userId: string): Promise<PortainerClient> {
  const config = await getPortainerConfig(userId);
  return new PortainerClient(config);
}

export const getContainersTool = ai.defineTool(
  {
    name: "getContainers",
    description: "Get all containers from a specific endpoint in Portainer. Returns a list of containers with basic information.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint to get containers from"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getContainers(input.endpointId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getContainerTool = ai.defineTool(
  {
    name: "getContainer",
    description: "Get detailed information about a specific container including configuration, state, networks, mounts, etc. Use this when user asks about details of a specific container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to get details for."),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getContainer(input.endpointId, input.containerId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getContainerStatsTool = ai.defineTool(
  {
    name: "getContainerStats",
    description: "Get real-time statistics for a specific container including CPU usage, memory usage, network I/O, disk I/O. Use this when user asks about container performance, resource usage, or monitoring.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to get stats for"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getContainerStats(input.endpointId, input.containerId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getVolumesTool = ai.defineTool(
  {
    name: "getVolumes",
    description: "Get all volumes from a specific endpoint in Portainer. Returns a list of volumes with basic information.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint to get volumes from"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getVolumes(input.endpointId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getVolumeTool = ai.defineTool(
  {
    name: "getVolume",
    description: "Get detailed information about a specific volume including mount point, driver, labels, options, etc. Use this when user asks about details of a specific volume.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the volume is located"),
      volumeName: z.string().describe("The name of the volume to get details for"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getVolume(input.endpointId, input.volumeName);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getNetworksTool = ai.defineTool(
  {
    name: "getNetworks",
    description: "Get all networks from a specific endpoint in Portainer. Returns a list of networks with basic information.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint to get networks from"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getNetworks(input.endpointId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getNetworkTool = ai.defineTool(
  {
    name: "getNetwork",
    description: "Get detailed information about a specific network including IPAM configuration, drivers, connected containers, etc. Use this when user asks about details of a specific network.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the network is located"),
      networkId: z.string().describe("The ID or name of the network to get details for"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getNetwork(input.endpointId, input.networkId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getImagesTool = ai.defineTool(
  {
    name: "getImages",
    description: "Get all images from a specific endpoint in Portainer. Returns a list of images with basic information.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint to get images from"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getImages(input.endpointId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const getImageTool = ai.defineTool(
  {
    name: "getImage",
    description: "Get detailed information about a specific image including layers, size, created date, tags, etc. Use this when user asks about details of a specific image.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the image is located"),
      imageId: z.string().describe("The ID of the image to get details for. Can be image ID or image name:tag"),
    }),
    outputSchema: z.any(),
  },
  async (input) => {
    try {
      const client = await getClientForUser(input.userId);
      return await client.getImage(input.endpointId, input.imageId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const portainerTools = [
  getContainersTool,
  getContainerTool,
  getContainerStatsTool,
  getVolumesTool,
  getVolumeTool,
  getNetworksTool,
  getNetworkTool,
  getImagesTool,
  getImageTool,
];

