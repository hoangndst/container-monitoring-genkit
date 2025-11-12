import { Router } from "express";
import { chatFlow } from "../flows/chatFlow";
import { ChatFlowInput } from "../schemas/message";
import { logger } from "../utils/logger";

const router = Router();

router.post("/chat", async (req, res) => {
  try {
    const { message, history = [], platform, username } = req.body as ChatFlowInput;

    if (!message || !platform || !username) {
      return res.status(400).json({
        error: "Missing required fields: message, platform, and username are required",
      });
    }

    const fullResponse = await chatFlow({
      message,
      history,
      platform,
      username,
    });

    return res.json({
      success: true,
      response: fullResponse,
    });
  } catch (error) {
    logger.error("ChatRoute", "Chat endpoint error", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";

    const formattedError = `## Error\n\n${errorMessage}`;

    return res.status(500).json({
      success: false,
      error: errorMessage,
      response: formattedError,
    });
  }
});

export default router;

