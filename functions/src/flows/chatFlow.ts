import { z } from "zod";
import { ai } from "../config/ai";
import { chatFlowInputSchema, Message } from "../schemas/message";
import { portainerTools } from "../tools/portainer";
import { getPortainerConfig } from "../config/portainerConfig";
import { googleAI } from "@genkit-ai/googleai";
import { buildSystemPrompt } from "../config/prompts";

const MAX_HISTORY_LENGTH = 20;

function formatHistory(history: Message[]): Array<{ text: string }> {
  const promptParts: Array<{ text: string }> = [];

  const recentHistory = history.slice(-MAX_HISTORY_LENGTH);

  for (const msg of recentHistory) {
    if (msg.role === "user") {
      promptParts.push({ text: `User: ${msg.content}` });
    } else {
      promptParts.push({ text: `Assistant: ${msg.content}` });
    }
  }

  return promptParts;
}

function buildPrompt(message: string, history: Message[] = []): Array<{ text: string }> {
  const promptParts: Array<{ text: string }> = [];

  if (history.length > 0) {
    promptParts.push(...formatHistory(history));
  }

  promptParts.push({ text: `User: ${message}` });

  return promptParts.length > 1 ?
    promptParts :
    [{ text: message }];
}

export const chatFlow = ai.defineFlow(
  {
    name: "chatFlow",
    inputSchema: chatFlowInputSchema,
    outputSchema: z.string(),
  },
  async (input, { sendChunk }) => {
    const { message, history = [], endpointId, userId } = input;

    try {
      await getPortainerConfig(userId);

      const prompt = buildPrompt(message, history);

      const systemPrompt = buildSystemPrompt(endpointId, userId);

      const response = ai.generateStream({
        model: googleAI.model("gemini-2.5-flash"),
        prompt: prompt,
        tools: portainerTools,
        system: systemPrompt,
      });

      let fullResponse = "";
      for await (const chunk of response.stream) {
        if (chunk.text) {
          fullResponse += chunk.text;
          sendChunk(chunk.text);
        }
      }

      return fullResponse;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      console.error("[chatFlow] Error occurred:", {
        message: errorMessage,
        stack: errorStack,
        userId,
        endpointId,
      });

      if (errorMessage.includes("Portainer config") ||
        errorMessage.includes("not found") ||
        errorMessage.includes("missing required fields")) {
        console.error("[chatFlow] Config error:", errorMessage);
        const friendlyMessage = "⚠️ Portainer configuration not found or incomplete.\n\n" +
          "Please configure your Portainer settings:\n" +
          "1. Go to Settings in the app\n" +
          "2. Enter your Portainer domain and API token\n" +
          "3. Verify your credentials are correct";

        for (const char of friendlyMessage) {
          sendChunk(char);
        }
        return friendlyMessage;
      }

      if (errorMessage.includes("AUTHENTICATION_ERROR")) {
        console.error("[chatFlow] Authentication error:", errorMessage);
        const authMessage = "⚠️ Portainer authentication failed.\n\n" +
          "Please verify your settings:\n" +
          "1. Check that your Portainer domain is correct\n" +
          "2. Ensure your API token is valid and not expired\n" +
          "3. Try regenerating your API token in Portainer\n" +
          "4. Make sure your Portainer server is accessible";

        for (const char of authMessage) {
          sendChunk(char);
        }
        return authMessage;
      }

      if (errorMessage.includes("NETWORK_ERROR")) {
        console.error("[chatFlow] Network error:", errorMessage);
        const networkMessage = "⚠️ Cannot connect to Portainer server.\n\n" +
          "Please check:\n" +
          "1. Your Portainer domain configuration\n" +
          "2. Your network connection\n" +
          "3. Whether your Portainer server is running";

        for (const char of networkMessage) {
          sendChunk(char);
        }
        return networkMessage;
      }

      console.error("[chatFlow] Unexpected error:", errorMessage, errorStack);
      const genericMessage = "⚠️ An error occurred while processing your request.\n\n" +
        "Please try:\n" +
        "1. Checking your Portainer configuration\n" +
        "2. Verifying your network connection\n" +
        "3. Trying again in a few moments\n\n" +
        "4. If the problem persists, please contact support.";

      for (const char of genericMessage) {
        sendChunk(char);
      }
      return genericMessage;
    }
  },
);

