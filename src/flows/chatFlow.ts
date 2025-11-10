import { z } from "zod";
import { ai } from "../config/ai";
import { chatFlowInputSchema, Message, ChatFlowInput } from "../schemas/message";
import { getPortainerConfig } from "../config/portainerConfig";
import { googleAI } from "@genkit-ai/googleai";
import { buildSystemPrompt } from "../config/prompts";
import { initializeAdminIfNeeded, getUserRole } from "../config/userRoles";
import { getAllowedTools } from "../config/permissions";
import { logger } from "../utils/logger";
import { GenerateOptions } from "@genkit-ai/ai";

const MAX_HISTORY_LENGTH = 20;
const MODEL_NAME = "gemini-2.5-flash";

interface ChatContext {
  userId: string;
  userRole: "user" | "super_user" | "admin";
  effectiveEndpointId: string | undefined;
  allowedTools: any[];
  systemPrompt: string;
}

interface ErrorHandlerOptions {
  sendChunk?: (chunk: string) => void;
}

/**
 * Format message history for AI model consumption
 */
function formatHistory(history: Message[]): GenerateOptions["messages"] {
  return history.slice(-MAX_HISTORY_LENGTH).map((msg) => ({
    role: msg.role,
    content: [{ text: msg.content }],
  }));
}

/**
 * Shared helper to prepare chat context (auth, permissions, config)
 */
async function prepareChatContext(
  input: ChatFlowInput
): Promise<ChatContext | { error: string }> {
  const { userId } = input;

  // Initialize admin if needed (only runs once on first access)
  await initializeAdminIfNeeded();

  // Get user role - if user not in database, reject access
  const userRole = await getUserRole(userId);

  if (!userRole) {
    return {
      error: "❌ Yo bro, you're not authorized to use this system, no cap. " +
        "You need to be added to the system first. Contact an admin, fam. 🔒",
    };
  }

  // Filter tools based on permissions
  const allowedTools = getAllowedTools(userRole);

  logger.debug("chatFlow", "User permissions", {
    userId,
    role: userRole,
    allowedToolsCount: allowedTools.length,
  });

  const config = await getPortainerConfig(userId);

  // Use endpointId from environment variable via config
  const effectiveEndpointId = config.endpointId;

  const systemPrompt = await buildSystemPrompt(effectiveEndpointId, userId, userRole);

  return {
    userId,
    userRole,
    effectiveEndpointId,
    allowedTools,
    systemPrompt,
  };
}

/**
 * Handle errors and return appropriate user-friendly messages
 */
function handleError(
  error: unknown,
  userId: string,
  options: ErrorHandlerOptions = {}
): string {
  const { sendChunk } = options;
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;

  logger.error("chatFlow", "Error occurred", {
    message: errorMessage,
    stack: errorStack,
    userId,
  });

  let message: string;

  if (errorMessage.includes("Portainer config") ||
    errorMessage.includes("not found") ||
    errorMessage.includes("missing required fields")) {
    logger.error("chatFlow", "Config error", error);
    message = "⚠️ Portainer configuration not found or incomplete.\n\n" +
      "Please configure your Portainer settings:\n" +
      "1. Go to Settings in the app\n" +
      "2. Enter your Portainer domain and API token\n" +
      "3. Verify your credentials are correct";
  } else if (errorMessage.includes("AUTHENTICATION_ERROR")) {
    logger.error("chatFlow", "Authentication error", error);
    message = "⚠️ Portainer authentication failed.\n\n" +
      "Please verify your settings:\n" +
      "1. Check that your Portainer domain is correct\n" +
      "2. Ensure your API token is valid and not expired\n" +
      "3. Try regenerating your API token in Portainer\n" +
      "4. Make sure your Portainer server is accessible";
  } else if (errorMessage.includes("NETWORK_ERROR")) {
    logger.error("chatFlow", "Network error", error);
    message = "⚠️ Cannot connect to Portainer server.\n\n" +
      "Please check:\n" +
      "1. Your Portainer domain configuration\n" +
      "2. Your network connection\n" +
      "3. Whether your Portainer server is running";
  } else if (errorMessage.includes("PERMISSION_DENIED")) {
    logger.warn("chatFlow", "Permission denied", { userId, error: errorMessage });
    message = "❌ Yo bro, you don't have permission to do that, no cap. " +
      "Check your role and try again, fam. 💡";
  } else {
    logger.error("chatFlow", "Unexpected error", error);
    message = "⚠️ An error occurred while processing your request.\n\n" +
      "Please try:\n" +
      "1. Checking your Portainer configuration\n" +
      "2. Verifying your network connection\n" +
      "3. Trying again in a few moments\n\n" +
      "4. If the problem persists, please contact support.";
  }

  // Send chunk by chunk if streaming
  if (sendChunk) {
    for (const char of message) {
      sendChunk(char);
    }
  }

  return message;
}

/**
 * Send message character by character (for streaming error messages)
 */
function sendMessageChunked(message: string, sendChunk: (chunk: string) => void): void {
  for (const char of message) {
    sendChunk(char);
  }
}

/**
 * Chat Flow - Non-streaming version (generate)
 * Returns complete response at once
 */
export const chatFlow = ai.defineFlow(
  {
    name: "chatFlow",
    inputSchema: chatFlowInputSchema,
    outputSchema: z.string(),
  },
  async (input: ChatFlowInput) => {
    const { message, history = [] } = input;

    try {
      // Prepare context (auth, permissions, config)
      const contextResult = await prepareChatContext(input);
      if ("error" in contextResult) {
        return contextResult.error;
      }

      const { allowedTools, systemPrompt } = contextResult;

      // Generate complete response
      const response = await ai.generate({
        model: googleAI.model(MODEL_NAME),
        prompt: message,
        tools: allowedTools,
        system: systemPrompt,
        messages: formatHistory(history),
      });

      return response.text || "";
    } catch (error) {
      return handleError(error, input.userId);
    }
  },
);

/**
 * Chat Flow Stream - Streaming version (generateStream)
 * Streams response chunks as they are generated
 */
export const chatFlowStream = ai.defineFlow(
  {
    name: "chatFlowStream",
    inputSchema: chatFlowInputSchema,
    outputSchema: z.string(),
  },
  async (input: ChatFlowInput, { sendChunk }: { sendChunk: (chunk: string) => void }) => {
    const { message, history = [] } = input;

    try {
      // Prepare context (auth, permissions, config)
      const contextResult = await prepareChatContext(input);
      if ("error" in contextResult) {
        sendMessageChunked(contextResult.error, sendChunk);
        return contextResult.error;
      }

      const { allowedTools, systemPrompt } = contextResult;
      logger.info("chatFlowStream", "Context result", contextResult);
      // Generate streaming response
      logger.info("prompt", "Prompt", message);
      logger.info("tools", "Tools", allowedTools);
      logger.info("messages", "Messages", formatHistory(history));
      const response = ai.generateStream({
        model: googleAI.model(MODEL_NAME),
        prompt: message,
        tools: allowedTools,
        system: systemPrompt,
        messages: formatHistory(history),
      });

      logger.info("chatFlowStream", "Response", response);

      let fullResponse = "";
      for await (const chunk of response.stream) {
        if (chunk.text) {
          fullResponse += chunk.text;
          sendChunk(chunk.text);
        }
      }

      return fullResponse;
    } catch (error) {
      return handleError(error, input.userId, { sendChunk });
    }
  },
);

