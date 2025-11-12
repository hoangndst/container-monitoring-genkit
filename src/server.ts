import express from "express";
import cors from "cors";
import { logger } from "./utils/logger";
import routes from "./routes";
import { initializeDatabase, migrateFromJson } from "./database/seed";

const app = express();
app.use(cors());
app.use(express.json());

try {
  initializeDatabase();
  migrateFromJson()
} catch (error) {
  logger.error("Server", "Database initialization error", error);
}

app.use("/", routes);

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "0.0.0.0";

app.listen(Number(PORT), HOST, () => {
  logger.info("Server", `🚀 Server running on http://${HOST}:${PORT}`);
  logger.info("Server", `📡 Health check: http://${HOST}:${PORT}/health`);
  logger.info("Server", `💬 Chat endpoint: http://${HOST}:${PORT}/api/chat`);
});
