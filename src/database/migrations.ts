import { getDatabase } from "./db";
import { logger } from "../utils/logger";

export function runMigrations(): void {
  const db = getDatabase();

  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      username TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'super_user', 'admin')),
      created_at TEXT NOT NULL,
      created_by TEXT,
      UNIQUE(platform, username)
    )
  `);

  // Create tool_permissions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS tool_permissions (
      tool_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'super_user', 'admin')),
      allowed INTEGER NOT NULL DEFAULT 1 CHECK(allowed IN (0, 1)),
      PRIMARY KEY(tool_name, role)
    )
  `);

  // Create indexes for better query performance
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_users_platform_username ON users(platform, username);
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_tool_permissions_role ON tool_permissions(role);
  `);

  logger.info("Migrations", "Database schema initialized");
}

// Seed initial tool permissions based on current permission structure
export function seedToolPermissions(): void {
  const db = getDatabase();

  // Read-only tools (available to all roles)
  const readOnlyTools = [
    "getContainers",
    "getContainer",
    "getContainerStats",
    "getVolumes",
    "getVolume",
    "getNetworks",
    "getNetwork",
    "getImages",
    "getImage",
    "listUsers",
    "getCurrentWeather",
    "getForecastWeather",
    "getHistoryWeather",
    "getAstronomy",
    "getWeatherMapTileUrl",
  ];

  // Write tools (super_user and admin only)
  const writeTools = [
    "startContainer",
    "stopContainer",
    "restartContainer",
    "killContainer",
    "pauseContainer",
    "unpauseContainer",
    "removeContainer",
    "connectContainerToNetwork",
    "removeVolume",
  ];

  // User management tools (super_user and admin)
  const userManagementTools = [
    "addUser",
    "removeUser",
  ];

  // Admin management tools (admin only)
  const adminManagementTools = [
    "addSuperUser",
    "removeSuperUser",
  ];

  const roles = ["user", "super_user", "admin"];

  // Insert read-only tools for all roles
  for (const tool of readOnlyTools) {
    for (const role of roles) {
      db.prepare(`
        INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
        VALUES (?, ?, 1)
      `).run(tool, role);
    }
  }

  // Insert write tools for super_user and admin
  for (const tool of writeTools) {
    for (const role of ["super_user", "admin"]) {
      db.prepare(`
        INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
        VALUES (?, ?, 1)
      `).run(tool, role);
    }
    // Explicitly deny for user role
    db.prepare(`
      INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
      VALUES (?, ?, 0)
    `).run(tool, "user");
  }

  // Insert user management tools for super_user and admin
  for (const tool of userManagementTools) {
    for (const role of ["super_user", "admin"]) {
      db.prepare(`
        INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
        VALUES (?, ?, 1)
      `).run(tool, role);
    }
    // Explicitly deny for user role
    db.prepare(`
      INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
      VALUES (?, ?, 0)
    `).run(tool, "user");
  }

  // Insert admin management tools for admin only
  for (const tool of adminManagementTools) {
    db.prepare(`
      INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
      VALUES (?, ?, 1)
    `).run(tool, "admin");
    // Explicitly deny for user and super_user roles
    for (const role of ["user", "super_user"]) {
      db.prepare(`
        INSERT OR IGNORE INTO tool_permissions (tool_name, role, allowed)
        VALUES (?, ?, 0)
      `).run(tool, role);
    }
  }

  logger.info("Migrations", "Tool permissions seeded");
}

