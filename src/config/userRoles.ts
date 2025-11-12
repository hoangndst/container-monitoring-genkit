import { getUserRole, createUser } from "../database/models/user";
import { logger } from "../utils/logger";
import { normalizeUsername } from "../schemas/auth";

export enum UserRole {
  USER = "user",
  SUPER_USER = "super_user",
  ADMIN = "admin",
}

/**
 * Get user role by platform and username
 */
export async function getUserRoleByPlatform(
  platform: string,
  username: string
): Promise<UserRole | null> {
  const normalizedUsername = normalizeUsername(username);
  return getUserRole(platform, normalizedUsername);
}

/**
 * Set user role
 */
export async function setUserRole(
  platform: string,
  username: string,
  role: UserRole,
  createdBy: string
): Promise<void> {
  const normalizedUsername = normalizeUsername(username);

  // Check if user exists
  const existingRole = getUserRole(platform, normalizedUsername);

  if (existingRole) {
    // Update existing user
    const { updateUserRole } = await import("../database/models/user.js");
    updateUserRole(platform, normalizedUsername, role, createdBy);
  } else {
    // Create new user
    createUser({
      platform,
      username: normalizedUsername,
      role,
      created_by: createdBy,
    });
  }
}

/**
 * Remove user
 */
export async function removeUser(platform: string, username: string): Promise<void> {
  const normalizedUsername = normalizeUsername(username);
  const { deleteUser } = await import("../database/models/user.js");
  deleteUser(platform, normalizedUsername);
}

/**
 * List users
 */
export async function listUsers(role?: UserRole) {
  const { listUsers: dbListUsers } = await import("../database/models/user.js");
  return dbListUsers(role);
}

/**
 * Initialize admin user if needed
 */
export async function initializeAdminIfNeeded(): Promise<void> {
  const { listUsers } = await import("../database/models/user.js");
  const users = listUsers();

  if (users.length === 0) {
    const adminTelegramId = process.env.INITIAL_ADMIN_TELEGRAM_ID;

    if (adminTelegramId) {
      const normalizedUsername = normalizeUsername(adminTelegramId);
      createUser({
        platform: "telegram",
        username: normalizedUsername,
        role: UserRole.ADMIN,
        created_by: "system",
      });
      logger.info(
        "userRoles",
        `Initialized admin user: telegram:@${normalizedUsername}`
      );
    } else {
      logger.warn(
        "userRoles",
        "No users found and INITIAL_ADMIN_TELEGRAM_ID not set. " +
        "Please set INITIAL_ADMIN_TELEGRAM_ID environment variable " +
        "(Telegram username, e.g., hoangndst or @hoangndst) or manually create admin user."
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

/**
 * Check if user has required role level
 */
export async function withAuthorization(
  platform: string,
  username: string,
  requiredRole: UserRole
): Promise<boolean> {
  const userRole = getUserRole(platform, username);
  if (!userRole) {
    return false; // User not found in system
  }

  // Check if user's role level is at least as high as required role level
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}
