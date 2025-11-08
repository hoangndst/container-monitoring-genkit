import { z } from "zod";

export const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string(),
});

export type Message = z.infer<typeof messageSchema>;

export const chatFlowInputSchema = z.object({
  message: z.string(),
  history: z.array(messageSchema).optional(),
  endpointId: z.string().optional().describe("The currently selected Portainer endpoint ID. If not provided, will use PORTAINER_ENDPOINT_ID from environment variables"),
  userId: z.string().describe("The Firebase user ID to fetch Portainer config from Firestore"),
});

export type ChatFlowInput = z.infer<typeof chatFlowInputSchema>;

