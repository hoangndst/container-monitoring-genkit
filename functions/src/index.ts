import { onCallGenkit } from "firebase-functions/https";
import * as admin from "firebase-admin";
import { chatFlow } from "./flows/chatFlow";
import { geminiApiKey } from "./config/secrets";

if (!admin.apps.length) {
  admin.initializeApp();
}

export const portainerChat = onCallGenkit(
  {
    secrets: [geminiApiKey],
  },
  chatFlow,
);
