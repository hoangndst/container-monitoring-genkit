import { z } from "zod";

export const messageSchema = z.object({
  role: z.enum(["user", "model"]),
  content: z.string(),
});

export type Message = z.infer<typeof messageSchema>;

export const chatFlowInputSchema = z.object({
  message: z.string(),
  history: z.array(messageSchema).optional(),
  userId: z.string().describe("The user ID to fetch Portainer config from database"),
});

export type ChatFlowInput = z.infer<typeof chatFlowInputSchema>;
