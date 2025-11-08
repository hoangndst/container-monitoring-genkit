import { z } from "zod";
import { ai } from "../config/ai";
import { chatFlowInputSchema, Message, ChatFlowInput } from "../schemas/message";
import { getPortainerConfig } from "../config/portainerConfig";
import { googleAI } from "@genkit-ai/googleai";
import { buildSystemPrompt } from "../config/prompts";
import { initializeAdminIfNeeded, getUserRole } from "../config/userRoles";
import { getAllowedTools } from "../config/permissions";
import { logger } from "../utils/logger";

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
  async (input: ChatFlowInput, { sendChunk }: { sendChunk: (chunk: string) => void }) => {
    const { message, history = [], endpointId, userId } = input;

    // Determine effective endpointId: use request value or fall back to environment variable
    let effectiveEndpointId: string | undefined = endpointId;

    try {
      // Initialize admin if needed (only runs once on first access)
      await initializeAdminIfNeeded();
      
      // Get user role - if user not in database, reject access
      const userRole = await getUserRole(userId);
      
      if (!userRole) {
        const accessDeniedMessage = "❌ Yo bro, you're not authorized to use this system, no cap. " +
          "You need to be added to the system first. Contact an admin, fam. 🔒";
        
        for (const char of accessDeniedMessage) {
          sendChunk(char);
        }
        return accessDeniedMessage;
      }
      
      // Filter tools based on permissions
      const allowedTools = getAllowedTools(userRole);
      
      logger.debug('chatFlow', 'User permissions', {
        userId,
        role: userRole,
        allowedToolsCount: allowedTools.length,
      });

      const config = await getPortainerConfig(userId);
      
      // Use endpointId from request, or fall back to environment variable
      effectiveEndpointId = endpointId || config.endpointId;

      const prompt = buildPrompt(message, history);

      const systemPrompt = buildSystemPrompt(effectiveEndpointId, userId, userRole);

      const response = ai.generateStream({
        model: googleAI.model("gemini-2.5-flash"),
        prompt: prompt,
        tools: allowedTools,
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

      logger.error("chatFlow", "Error occurred", {
        message: errorMessage,
        stack: errorStack,
        userId,
        endpointId: effectiveEndpointId,
      });

      if (errorMessage.includes("Portainer config") ||
        errorMessage.includes("not found") ||
        errorMessage.includes("missing required fields")) {
        logger.error("chatFlow", "Config error", error);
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
        logger.error("chatFlow", "Authentication error", error);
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
        logger.error("chatFlow", "Network error", error);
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

      if (errorMessage.includes("PERMISSION_DENIED")) {
        logger.warn("chatFlow", "Permission denied", { userId, error: errorMessage });
        const permissionMessage = "❌ Yo bro, you don't have permission to do that, no cap. " +
          "Check your role and try again, fam. 💡";

        for (const char of permissionMessage) {
          sendChunk(char);
        }
        return permissionMessage;
      }

      logger.error("chatFlow", "Unexpected error", error);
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

