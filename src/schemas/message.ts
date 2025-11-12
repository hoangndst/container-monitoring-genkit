import { z } from "zod";

export const messageSchema = z.object({
  role: z.enum(["user", "model"]),
  content: z.string(),
});

export type Message = z.infer<typeof messageSchema>;

export const chatFlowInputSchema = z.object({
  message: z.string(),
  history: z.array(messageSchema).optional(),
  platform: z.string().describe("Platform identifier (e.g., 'telegram', 'discord')"),
  username: z.string().describe("Username on the platform (without @ symbol)"),
});

export type ChatFlowInput = z.infer<typeof chatFlowInputSchema>;
