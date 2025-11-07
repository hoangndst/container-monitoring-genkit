import * as admin from "firebase-admin";

export interface PortainerConfig {
  domain: string;
  token: string;
  userId: string;
}

export async function getPortainerConfig(userId: string): Promise<PortainerConfig> {
  const db = admin.firestore();
  const configDoc = await db.collection("portainer_configs").doc(userId).get();

  if (!configDoc.exists) {
    throw new Error(`Portainer config not found for user: ${userId}`);
  }

  const data = configDoc.data();
  if (!data) {
    throw new Error(`Portainer config data is empty for user: ${userId}`);
  }

  if (!data.domain || !data.token) {
    throw new Error(`Portainer config missing required fields (domain or token) for user: ${userId}`);
  }

  let domain = (data.domain as string).trim();
  domain = domain.replace(/\/+$/, "");

  if (!domain.startsWith("http://") && !domain.startsWith("https://")) {
    throw new Error(`Portainer domain must start with http:// or https:// for user: ${userId}`);
  }

  const token = (data.token as string).trim();

  if (!token) {
    throw new Error(`Portainer token is empty for user: ${userId}`);
  }

  return {
    domain: domain,
    token: token,
    userId: userId,
  };
}
