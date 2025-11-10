import { chatFlow } from "./flows/chatFlow";
import express from "express";
import cors from "cors";
import { logger } from "./utils/logger";
import { ChatFlowInput } from "./schemas/message";

const app = express();
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Chat endpoint
app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [], userId } = req.body as ChatFlowInput;

    if (!message || !userId) {
      return res.status(400).json({
        error: "Missing required fields: message and userId are required",
      });
    }

    // Call the chat flow
    const fullResponse = await chatFlow({
      message,
      history,
      userId,
    });

    return res.json({
      success: true,
      response: fullResponse,
    });
  } catch (error) {
    logger.error("Server", "Chat endpoint error", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";

    const formattedError = `## Error\n\n${errorMessage}`;

    return res.status(500).json({
      success: false,
      error: errorMessage,
      response: formattedError,
    });
  }
});

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(Number(PORT), HOST, () => {
  logger.info("Server", `🚀 Server running on http://${HOST}:${PORT}`);
  logger.info("Server", `📡 Health check: http://${HOST}:${PORT}/health`);
  logger.info("Server", `💬 Chat endpoint: http://${HOST}:${PORT}/api/chat`);
});

