import { z } from "zod";
import { ai } from "../config/ai";
import { PortainerConfig, getPortainerConfig } from "../config/portainerConfig";
import { getUserRole } from "../config/userRoles";
import { logger } from "../utils/logger";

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
          logger.error("PortainerClient", `Authentication failed: ${endpoint}`, { status: response.status });
          throw new Error(`AUTHENTICATION_ERROR: Portainer API authentication failed. Please check your Portainer domain and API token in settings. Status: ${response.status}`);
        }

        if (response.status === 404) {
          throw new Error(`NOT_FOUND_ERROR: Resource not found. Status: ${response.status}`);
        }

        logger.error("PortainerClient", `API Error: ${endpoint}`, { status: response.status, response: errorText.substring(0, 200) });
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      if (error instanceof Error && (error.message.includes("AUTHENTICATION_ERROR") || error.message.includes("NOT_FOUND_ERROR"))) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        logger.error("PortainerClient", `Network error: Cannot connect to ${this.host}`);
        throw new Error(`NETWORK_ERROR: Cannot connect to Portainer server at ${this.host}. Please check your Portainer domain configuration and network connection.`);
      }

      logger.error("PortainerClient", `Request error: ${endpoint}`, error);
      throw error;
    }
  }

  async getContainers(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/json`);
  }

  async getContainer(endpointId: string, containerId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/json`);
  }

  async getContainerStats(endpointId: string, containerId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/stats?stream=false`);
  }

  async getVolumes(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/volumes`);
  }

  async getVolume(endpointId: string, volumeName: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/volumes/${volumeName}`);
  }

  async getNetworks(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/networks`);
  }

  async getNetwork(endpointId: string, networkId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/networks/${networkId}`);
  }

  async getImages(endpointId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/images/json`);
  }

  async getImage(endpointId: string, imageId: string): Promise<any> {
    return this.makeRequest(`/api/endpoints/${endpointId}/docker/v1.41/images/${imageId}/json`);
  }

  private async makePostRequest(endpoint: string, body?: any): Promise<any> {
    const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${this.host}${normalizedEndpoint}`;

    const headers: Record<string, string> = {
      "X-API-Key": this.apiKey,
      "Content-Type": "application/json",
    };

    let requestBody: string;
    if (body !== undefined && body !== null) {
      requestBody = JSON.stringify(body);
    } else {
      requestBody = "{}";
    }

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: requestBody,
      });

      if (!response.ok) {
        const errorText = await response.text();

        if (response.status === 401 || response.status === 403) {
          logger.error("PortainerClient", `Authentication failed: ${endpoint}`, { status: response.status });
          throw new Error(`AUTHENTICATION_ERROR: Portainer API authentication failed. Please check your Portainer domain and API token in settings. Status: ${response.status}`);
        }

        if (response.status === 404) {
          throw new Error(`NOT_FOUND_ERROR: Resource not found. Status: ${response.status}`);
        }

        console.error(`[PortainerClient] API Error (POST ${endpoint}): ${response.status}, Response: ${errorText.substring(0, 200)}`);
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : {};
    } catch (error) {
      if (error instanceof Error && (error.message.includes("AUTHENTICATION_ERROR") || error.message.includes("NOT_FOUND_ERROR"))) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        logger.error("PortainerClient", `Network error: Cannot connect to ${this.host}`);
        throw new Error(`NETWORK_ERROR: Cannot connect to Portainer server at ${this.host}. Please check your Portainer domain configuration and network connection.`);
      }

      logger.error("PortainerClient", `Request error: ${endpoint}`, error);
      throw error;
    }
  }

  private async makeDeleteRequest(endpoint: string): Promise<any> {
    const normalizedEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
    const url = `${this.host}${normalizedEndpoint}`;

    try {
      const response = await fetch(url, {
        method: "DELETE",
        headers: {
          "X-API-Key": this.apiKey,
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();

        if (response.status === 401 || response.status === 403) {
          logger.error("PortainerClient", `Authentication failed: ${endpoint}`, { status: response.status });
          throw new Error(`AUTHENTICATION_ERROR: Portainer API authentication failed. Please check your Portainer domain and API token in settings. Status: ${response.status}`);
        }

        if (response.status === 404) {
          throw new Error(`NOT_FOUND_ERROR: Resource not found. Status: ${response.status}`);
        }

        console.error(`[PortainerClient] API Error (DELETE ${endpoint}): ${response.status}, Response: ${errorText.substring(0, 200)}`);
        throw new Error(`Portainer API Error: ${response.status} ${errorText}`);
      }

      const text = await response.text();
      return text ? JSON.parse(text) : {};
    } catch (error) {
      if (error instanceof Error && (error.message.includes("AUTHENTICATION_ERROR") || error.message.includes("NOT_FOUND_ERROR"))) {
        throw error;
      }

      if (error instanceof TypeError && error.message.includes("fetch")) {
        logger.error("PortainerClient", `Network error: Cannot connect to ${this.host}`);
        throw new Error(`NETWORK_ERROR: Cannot connect to Portainer server at ${this.host}. Please check your Portainer domain configuration and network connection.`);
      }

      logger.error("PortainerClient", `Request error: ${endpoint}`, error);
      throw error;
    }
  }

  async startContainer(endpointId: string, containerId: string): Promise<any> {
    return this.makePostRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/start`);
  }

  async stopContainer(endpointId: string, containerId: string, timeout?: number): Promise<any> {
    const endpoint = `/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/stop${timeout ? `?t=${timeout}` : ""}`;
    return this.makePostRequest(endpoint);
  }

  async restartContainer(endpointId: string, containerId: string, timeout?: number): Promise<any> {
    const endpoint = `/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/restart${timeout ? `?t=${timeout}` : ""}`;
    return this.makePostRequest(endpoint);
  }

  async killContainer(endpointId: string, containerId: string, signal?: string): Promise<any> {
    const endpoint = `/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/kill${signal ? `?signal=${signal}` : ""}`;
    return this.makePostRequest(endpoint);
  }

  async pauseContainer(endpointId: string, containerId: string): Promise<any> {
    return this.makePostRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/pause`);
  }

  async unpauseContainer(endpointId: string, containerId: string): Promise<any> {
    return this.makePostRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}/unpause`);
  }

  async removeContainer(endpointId: string, containerId: string, force?: boolean, volumes?: boolean): Promise<any> {
    const params: string[] = [];
    if (force) params.push("force=true");
    if (volumes) params.push("v=true");
    const query = params.length > 0 ? `?${params.join("&")}` : "";
    return this.makeDeleteRequest(`/api/endpoints/${endpointId}/docker/v1.41/containers/${containerId}${query}`);
  }

  async connectContainerToNetwork(endpointId: string, networkId: string, containerId: string, aliases?: string[]): Promise<any> {
    const body: any = {
      Container: containerId,
    };
    if (aliases && aliases.length > 0) {
      body.EndpointConfig = {
        Aliases: aliases,
      };
    }
    return this.makePostRequest(`/api/endpoints/${endpointId}/docker/v1.41/networks/${networkId}/connect`, body);
  }

  async removeVolume(endpointId: string, volumeName: string, force?: boolean): Promise<any> {
    const query = force ? "?force=true" : "";
    return this.makeDeleteRequest(`/api/endpoints/${endpointId}/docker/v1.41/volumes/${volumeName}${query}`);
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

// Helper function to check if user has permission
async function checkUserPermission(
  userId: string,
  requiredRole?: "super_user" | "admin"
): Promise<{ allowed: boolean; error?: string }> {
  const userRole = await getUserRole(userId);
  
  // User must exist in database
  if (!userRole) {
    return {
      allowed: false,
      error: "PERMISSION_DENIED: User not found in system. You must be added to the system first.",
    };
  }
  
  // If no specific role required, any authenticated user can proceed
  if (!requiredRole) {
    return { allowed: true };
  }
  
  // Check role requirement
  if (requiredRole === "admin" && userRole !== "admin") {
    return {
      allowed: false,
      error: "PERMISSION_DENIED: Admin role required.",
    };
  }
  
  if (requiredRole === "super_user" && userRole !== "super_user" && userRole !== "admin") {
    return {
      allowed: false,
      error: "PERMISSION_DENIED: Super user or admin role required.",
    };
  }
  
  return { allowed: true };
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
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
  async (input: any) => {
    try {
      // Check permission - user must exist in database
      const permission = await checkUserPermission(input.userId);
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.getImage(input.endpointId, input.imageId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const startContainerTool = ai.defineTool(
  {
    name: "startContainer",
    description: "Start a stopped container. Use this when user wants to start a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to start"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.startContainer(input.endpointId, input.containerId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const stopContainerTool = ai.defineTool(
  {
    name: "stopContainer",
    description: "Stop a running container gracefully. Use this when user wants to stop a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to stop"),
      timeout: z.number().optional().describe("Timeout in seconds to wait for the container to stop before killing it"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.stopContainer(input.endpointId, input.containerId, input.timeout);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const restartContainerTool = ai.defineTool(
  {
    name: "restartContainer",
    description: "Restart a container. Use this when user wants to restart a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to restart"),
      timeout: z.number().optional().describe("Timeout in seconds to wait for the container to stop before killing it"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.restartContainer(input.endpointId, input.containerId, input.timeout);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const killContainerTool = ai.defineTool(
  {
    name: "killContainer",
    description: "Kill a container immediately (force stop). This is a destructive action. Use this when user explicitly wants to force kill a container. WARNING: This action cannot be undone.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to kill"),
      signal: z.string().optional().describe("Signal to send to the container (default: SIGKILL)"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.killContainer(input.endpointId, input.containerId, input.signal);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const pauseContainerTool = ai.defineTool(
  {
    name: "pauseContainer",
    description: "Pause a running container. Use this when user wants to pause a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to pause"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.pauseContainer(input.endpointId, input.containerId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const unpauseContainerTool = ai.defineTool(
  {
    name: "unpauseContainer",
    description: "Unpause a paused container. Use this when user wants to unpause a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to unpause"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.unpauseContainer(input.endpointId, input.containerId);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const removeContainerTool = ai.defineTool(
  {
    name: "removeContainer",
    description: "Remove (delete) a container. This is a destructive action that cannot be undone. WARNING: This will permanently delete the container. Use this ONLY when user explicitly confirms they want to delete a container.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container is located"),
      containerId: z.string().describe("The ID or name of the container to remove"),
      force: z.boolean().optional().describe("Force removal even if container is running"),
      volumes: z.boolean().optional().describe("Remove associated volumes"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.removeContainer(input.endpointId, input.containerId, input.force, input.volumes);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const connectContainerToNetworkTool = ai.defineTool(
  {
    name: "connectContainerToNetwork",
    description: "Connect a container to a network. Use this when user wants to connect a container to a specific network.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the container and network are located"),
      networkId: z.string().describe("The ID or name of the network to connect to"),
      containerId: z.string().describe("The ID or name of the container to connect"),
      aliases: z.array(z.string()).optional().describe("Network aliases for the container in this network"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.connectContainerToNetwork(input.endpointId, input.networkId, input.containerId, input.aliases);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

export const removeVolumeTool = ai.defineTool(
  {
    name: "removeVolume",
    description: "Remove (delete) a volume. This is a destructive action that cannot be undone. WARNING: This will permanently delete the volume and all its data. Use this ONLY when user explicitly confirms they want to delete a volume.",
    inputSchema: z.object({
      userId: z.string().describe("The user ID to fetch Portainer config for"),
      endpointId: z.string().describe("The ID of the endpoint where the volume is located"),
      volumeName: z.string().describe("The name of the volume to remove"),
      force: z.boolean().optional().describe("Force removal even if volume is in use"),
    }),
    outputSchema: z.any(),
  },
  async (input: any) => {
    try {
      // Check permission - super_user or admin required for write operations
      const permission = await checkUserPermission(input.userId, "super_user");
      if (!permission.allowed) {
        return { error: permission.error };
      }
      
      const client = await getClientForUser(input.userId);
      return await client.removeVolume(input.endpointId, input.volumeName, input.force);
    } catch (error) {
      return formatToolError(error);
    }
  }
);

// Export user management tools (will be filtered by permissions in chatFlow)
export {
  addUserTool,
  removeUserTool,
  addSuperUserTool,
  removeSuperUserTool,
  listUsersTool,
  listSuperUsersTool,
} from "./userManagement";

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
  startContainerTool,
  stopContainerTool,
  restartContainerTool,
  killContainerTool,
  pauseContainerTool,
  unpauseContainerTool,
  removeContainerTool,
  connectContainerToNetworkTool,
  removeVolumeTool,
];

