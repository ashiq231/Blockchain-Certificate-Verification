import { config } from "./config.js";
import { logger } from "./lib/logger.js";
import { createApp } from "./app.js";
import { getContract } from "./lib/chain.js";

const app = createApp();
const server = app.listen(config.PORT, () => logger.info(`API listening on :${config.PORT} (${config.NODE_ENV})`));
server.headersTimeout = 30_000;
server.requestTimeout = 120_000;

// Connect to (or deploy) the contract at start-up; retried on demand if the chain is down.
getContract().catch((e) => logger.error({ err: e.message }, "Blockchain not ready yet — will retry on first use"));

const shutdown = (sig) => {
  logger.info(`${sig} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("unhandledRejection", (e) => logger.error({ err: e }, "unhandledRejection"));
