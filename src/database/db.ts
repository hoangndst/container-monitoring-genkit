import Database from "better-sqlite3";
import * as path from "path";
import * as fs from "fs";
import { logger } from "../utils/logger";

const isDevelopment = __dirname.includes("/src/");
const DATA_DIR = path.join(__dirname, isDevelopment ? "../../data" : "../data");
const DB_PATH = path.join(DATA_DIR, "genkit.db");

export function ensureDataDirectory(): void {
  try {
    fs.accessSync(DATA_DIR);
  } catch {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

let dbInstance: Database.Database | null = null;

export function getDatabase(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  ensureDataDirectory();
  dbInstance = new Database(DB_PATH);
  
  dbInstance.pragma("foreign_keys = ON");
  
  dbInstance.pragma("journal_mode = WAL");
  
  logger.info("Database", `Connected to SQLite database at ${DB_PATH}`);
  
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
    logger.info("Database", "Database connection closed");
  }
}

