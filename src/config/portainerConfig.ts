import { portainerDomain, portainerToken, portainerEndpointId } from "./secrets";

export interface PortainerConfig {
  domain: string;
  token: string;
  platform: string;
  username: string;
  endpointId?: string;
}

export async function getPortainerConfig(platform: string, username: string): Promise<PortainerConfig> {
  const domain = portainerDomain;
  const token = portainerToken;
  const endpointId = portainerEndpointId;

  if (!domain || !token) {
    throw new Error(
      "Portainer configuration missing. Please set PORTAINER_DOMAIN and PORTAINER_TOKEN environment variables."
    );
  }

  let normalizedDomain = domain.trim();
  normalizedDomain = normalizedDomain.replace(/\/+$/, "");

  if (!normalizedDomain.startsWith("http://") && !normalizedDomain.startsWith("https://")) {
    throw new Error(
      `Portainer domain must start with http:// or https://. Current value: ${normalizedDomain}`
    );
  }

  const normalizedToken = token.trim();

  if (!normalizedToken) {
    throw new Error("Portainer token is empty. Please set PORTAINER_TOKEN environment variable.");
  }

  return {
    domain: normalizedDomain,
    token: normalizedToken,
    platform: platform,
    username: username,
    endpointId: endpointId,
  };
}
