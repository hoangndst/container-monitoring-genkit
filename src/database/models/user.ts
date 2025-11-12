import { getDatabase } from "../db";
import { UserRole } from "../../config/userRoles";

export interface User {
  id: number;
  platform: string;
  username: string;
  role: UserRole;
  created_at: string;
  created_by: string | null;
}

export interface CreateUserInput {
  platform: string;
  username: string;
  role: UserRole;
  created_by: string | null;
}

/**
 * Get user by platform and username
 */
export function getUserByPlatformAndUsername(
  platform: string,
  username: string
): User | null {
  const db = getDatabase();
  const user = db
    .prepare("SELECT * FROM users WHERE platform = ? AND username = ?")
    .get(platform, username) as User | undefined;

  return user || null;
}

/**
 * Get user role by platform and username
 */
export function getUserRole(
  platform: string,
  username: string
): UserRole | null {
  const user = getUserByPlatformAndUsername(platform, username);
  return user?.role || null;
}

/**
 * Create a new user
 */
export function createUser(input: CreateUserInput): User {
  const db = getDatabase();
  const now = new Date().toISOString();

  const result = db
    .prepare(
      `INSERT INTO users (platform, username, role, created_at, created_by)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(
      input.platform,
      input.username,
      input.role,
      now,
      input.created_by
    );

  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(result.lastInsertRowid) as User;

  return user;
}

/**
 * Update user role
 */
export function updateUserRole(
  platform: string,
  username: string,
  role: UserRole,
  updated_by: string
): User | null {
  const db = getDatabase();
  const result = db
    .prepare(
      `UPDATE users SET role = ? WHERE platform = ? AND username = ?`
    )
    .run(role, platform, username);

  if (result.changes === 0) {
    return null;
  }

  return getUserByPlatformAndUsername(platform, username);
}

/**
 * Delete user
 */
export function deleteUser(platform: string, username: string): boolean {
  const db = getDatabase();
  const result = db
    .prepare("DELETE FROM users WHERE platform = ? AND username = ?")
    .run(platform, username);

  return result.changes > 0;
}

/**
 * List users, optionally filtered by role
 */
export function listUsers(role?: UserRole): User[] {
  const db = getDatabase();

  if (role) {
    return db
      .prepare("SELECT * FROM users WHERE role = ? ORDER BY created_at DESC")
      .all(role) as User[];
  }

  return db
    .prepare("SELECT * FROM users ORDER BY created_at DESC")
    .all() as User[];
}

/**
 * Check if user exists
 */
export function userExists(platform: string, username: string): boolean {
  const user = getUserByPlatformAndUsername(platform, username);
  return user !== null;
}

/**
 * Count users by role
 */
export function countUsersByRole(role: UserRole): number {
  const db = getDatabase();
  const result = db
    .prepare("SELECT COUNT(*) as count FROM users WHERE role = ?")
    .get(role) as { count: number };

  return result.count;
}

