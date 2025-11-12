import { getDatabase } from "./db";
import { runMigrations, seedToolPermissions } from "./migrations";
import { createUser } from "./models/user";
import { UserRole } from "../config/userRoles";
import { logger } from "../utils/logger";

export function initializeDatabase(): void {
  logger.info("Seed", "Initializing database...");
  
  runMigrations();
  
  seedToolPermissions();
  
  const db = getDatabase();
  const userCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as {
    count: number;
  };

  if (userCount.count === 0) {
    const adminTelegramId = process.env.INITIAL_ADMIN_TELEGRAM_ID;
    
    if (adminTelegramId) {
      const normalizedUsername = adminTelegramId.startsWith("@")
        ? adminTelegramId.substring(1)
        : adminTelegramId;
      
      createUser({
        platform: "telegram",
        username: normalizedUsername,
        role: UserRole.ADMIN,
        created_by: "system",
      });
      
      logger.info(
        "Seed",
        `Initialized admin user: telegram:@${normalizedUsername}`
      );
    } else {
      logger.warn(
        "Seed",
        "No users found and INITIAL_ADMIN_TELEGRAM_ID not set. " +
        "Please set INITIAL_ADMIN_TELEGRAM_ID environment variable " +
        "(Telegram username, e.g., hoangndst or @hoangndst) or manually create admin user."
      );
    }
  }
  
  logger.info("Seed", "Database initialization complete");
}

export function migrateFromJson(): void {
  const fs = require("fs");
  const path = require("path");
  
  const isDevelopment = __dirname.includes("/src/");
  const DATA_DIR = path.join(
    __dirname,
    isDevelopment ? "../../data" : "../data"
  );
  const USERS_FILE = path.join(DATA_DIR, "users.json");

  try {
    if (!fs.existsSync(USERS_FILE)) {
      logger.info("Migration", "No users.json file found, skipping migration");
      return;
    }

    const content = fs.readFileSync(USERS_FILE, "utf-8");
    const data = JSON.parse(content) as {
      users: {
        [telegramId: string]: {
          role: string;
          createdAt: string;
          createdBy: string | null;
        };
      };
    };

    const db = getDatabase();
    let migratedCount = 0;

    for (const [username, userData] of Object.entries(data.users)) {
      const normalizedUsername = username.startsWith("@")
        ? username.substring(1)
        : username;

      const existing = db
        .prepare(
          "SELECT * FROM users WHERE platform = ? AND username = ?"
        )
        .get("telegram", normalizedUsername);

      if (!existing) {
        createUser({
          platform: "telegram",
          username: normalizedUsername,
          role: userData.role as UserRole,
          created_by: userData.createdBy || null,
        });
        migratedCount++;
      }
    }

    logger.info(
      "Migration",
      `Migrated ${migratedCount} users from users.json to SQLite`
    );
  } catch (error) {
    logger.error("Migration", "Error migrating from JSON", error);
    throw error;
  }
}

