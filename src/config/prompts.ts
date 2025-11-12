import * as fs from "fs/promises";
import * as path from "path";
import { logger } from "../utils/logger";

const isDevelopment = __dirname.includes("/src/");
const DATA_DIR = path.join(__dirname, isDevelopment ? "../../data" : "../data");
const PROMPT_FILE = path.join(DATA_DIR, "base-prompt.md");

// Cache for the loaded prompt with file modification time
let cachedPrompt: string | null = null;
let cachedPromptMtime: number | null = null;

// Role permission descriptions (pre-computed for performance)
const ROLE_PERMISSIONS: Record<"user" | "super_user" | "admin", string[]> = {
  user: [
    "User has READ-ONLY access. Can use get/list tools and list users/super_users.",
    "Cannot perform write operations (start, stop, remove, etc.)",
    "Cannot manage users.",
  ],
  super_user: [
    "User has READ-WRITE access. Can use all Portainer tools.",
    "Can manage regular users (add/remove users with 'user' role).",
    "Cannot manage super_users or admins.",
  ],
  admin: [
    "User has FULL ADMIN access. Can use all tools.",
    "Can manage all users (add/remove users, super_users, and admins).",
    "Can list all users and super_users.",
  ],
};

async function ensureDataDirectory(): Promise<void> {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function loadBasePrompt(): Promise<string> {
  try {
    await ensureDataDirectory();

    // Get file stats to check modification time
    let fileStats;
    try {
      fileStats = await fs.stat(PROMPT_FILE);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error("prompts", "Prompt file not found", {
        file: PROMPT_FILE,
        error: errorMessage,
      });
      throw new Error(`Prompt file not found at ${PROMPT_FILE}: ${errorMessage}`);
    }

    const currentMtime = fileStats.mtimeMs;

    // If cache exists and file hasn't changed, return cached version
    if (cachedPrompt !== null && cachedPromptMtime === currentMtime) {
      return cachedPrompt;
    }

    // File changed or cache doesn't exist - reload
    const content = await fs.readFile(PROMPT_FILE, "utf-8");
    cachedPrompt = content.trim();
    cachedPromptMtime = currentMtime;

    logger.debug("prompts", "Loaded base prompt from file", {
      file: PROMPT_FILE,
      reloaded: cachedPromptMtime !== null,
      mtime: new Date(currentMtime).toISOString(),
    });

    return cachedPrompt;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error("prompts", "Failed to load base prompt from file", {
      file: PROMPT_FILE,
      error: errorMessage,
    });
    throw new Error(`Failed to load base prompt from ${PROMPT_FILE}: ${errorMessage}`);
  }
}

/**
 * Builds the system prompt by combining base prompt with user-specific context.
 * Optimized for performance with pre-computed role permissions and efficient string building.
 */
export async function buildSystemPrompt(
  endpointId?: string,
  userId?: string,
  userRole?: "user" | "super_user" | "admin" | null
): Promise<string> {
  const basePrompt = await loadBasePrompt();

  // Early return if no context needed
  if (!userId && !userRole && !endpointId) {
    return basePrompt;
  }

  // Build context parts efficiently using template literals
  const contextParts: string[] = [];

  // User context
  if (userId) {
    contextParts.push(
      "=== USER CONTEXT ===",
      `IMPORTANT: All tool calls MUST include platform and username parameters.`,
      `User ID: "${userId}" (format: platform:username)`,
      "Every tool requires platform and username as parameters."
    );
  }

  // Role permissions (using pre-computed map)
  if (userRole) {
    contextParts.push(
      "=== USER ROLE & PERMISSIONS ===",
      `Current user role: ${userRole}`,
      ...ROLE_PERMISSIONS[userRole]
    );
  }
  // Note: If userRole is null, access is denied at chatFlow level before reaching here

  // Endpoint context
  if (endpointId) {
    contextParts.push(
      "=== ENDPOINT CONTEXT ===",
      `The user is currently working with endpoint ID: "${endpointId}"`,
      "IMPORTANT: All Portainer tools automatically use the endpointId from the environment configuration.",
      "You do NOT need to pass endpointId as a parameter to any tool - it is automatically retrieved from the system configuration.",
      "When user asks about containers, volumes, networks, or images, they are referring to resources in this endpoint."
    );
  }

  // Combine base prompt with context (only if context exists)
  return `${basePrompt}\n\n${contextParts.join("\n")}`;
}
