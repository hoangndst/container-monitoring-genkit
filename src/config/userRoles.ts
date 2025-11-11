import * as fs from "fs/promises";
import * as path from "path";
import { logger } from "../utils/logger";

export enum UserRole {
  USER = "user",
  SUPER_USER = "super_user",
  ADMIN = "admin",
}

export interface UserData {
  users: {
    [telegramId: string]: {
      role: UserRole;
      createdAt: string;
      createdBy: string | null;
    };
  };
}

const isDevelopment = __dirname.includes("/src/");
const DATA_DIR = path.join(__dirname, isDevelopment ? "../../data" : "../data");
const USERS_FILE = path.join(DATA_DIR, "users.json");

export function getUsersFilePath(): string {
  return USERS_FILE;
}

export async function ensureDataDirectory(): Promise<void> {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

export async function readUsersFile(): Promise<UserData> {
  await ensureDataDirectory();

  try {
    const content = await fs.readFile(USERS_FILE, "utf-8");
    const data = JSON.parse(content) as UserData;

    // Validate structure
    if (!data.users || typeof data.users !== "object") {
      return { users: {} };
    }

    return data;
  } catch (error) {
    // File doesn't exist or is invalid, return empty structure
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { users: {} };
    }
    throw error;
  }
}

export async function writeUsersFile(data: UserData): Promise<void> {
  await ensureDataDirectory();

  // Atomic write: write to temp file then rename
  const tempFile = `${USERS_FILE}.tmp`;
  const content = JSON.stringify(data, null, 2);

  try {
    await fs.writeFile(tempFile, content, "utf-8");
    await fs.rename(tempFile, USERS_FILE);
  } catch (error) {
    // Clean up temp file if rename fails
    try {
      await fs.unlink(tempFile);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

export async function getUserRole(userId: string): Promise<UserRole | null> {
  const data = await readUsersFile();
  const user = data.users[userId];
  return user?.role || null;
}

export async function setUserRole(
  userId: string,
  role: UserRole,
  createdBy: string
): Promise<void> {
  const data = await readUsersFile();

  data.users[userId] = {
    role,
    createdAt: new Date().toISOString(),
    createdBy: createdBy || null,
  };

  await writeUsersFile(data);
}

export async function removeUser(userId: string): Promise<void> {
  const data = await readUsersFile();

  if (data.users[userId]) {
    delete data.users[userId];
    await writeUsersFile(data);
  }
}

export async function listUsers(
  role?: UserRole
): Promise<Array<{ userId: string; role: UserRole }>> {
  const data = await readUsersFile();
  const users = Object.entries(data.users)
    .filter(([_, user]) => !role || user.role === role)
    .map(([userId, user]) => ({
      userId,
      role: user.role,
    }));

  return users;
}

// Helper function to normalize username (remove @ if present)
function normalizeUsername(username: string): string {
  return username.startsWith("@") ? username.substring(1) : username;
}

export async function initializeAdminIfNeeded(): Promise<void> {
  const data = await readUsersFile();

  // Check if there are any users
  const hasUsers = Object.keys(data.users).length > 0;

  if (!hasUsers) {
    const adminTelegramId = process.env.INITIAL_ADMIN_TELEGRAM_ID;

    if (adminTelegramId) {
      // Normalize username (remove @ if present)
      const normalizedUsername = normalizeUsername(adminTelegramId);
      await setUserRole(normalizedUsername, UserRole.ADMIN, "system");
      logger.info("userRoles", `Initialized admin user: @${normalizedUsername}`);
    } else {
      logger.warn(
        "userRoles",
        "No users found and INITIAL_ADMIN_TELEGRAM_ID not set. Please set INITIAL_ADMIN_TELEGRAM_ID environment variable (Telegram username, e.g., hoangndst or @hoangndst) or manually create admin user."
      );
    }
  }
}

// Role hierarchy levels
const ROLE_HIERARCHY: Record<UserRole, number> = {
  [UserRole.USER]: 1,
  [UserRole.SUPER_USER]: 2,
  [UserRole.ADMIN]: 3,
};

export async function withAuthorization(userId: string, requiredRole: UserRole): Promise<boolean> {
  const userRole = await getUserRole(userId);
  if (!userRole) {
    return false; // User not found in system
  }

  // Check if user's role level is at least as high as required role level
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}
