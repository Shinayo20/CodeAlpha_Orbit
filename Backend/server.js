const express = require("express");
const mongoose = require("mongoose");
const config = require("./config/env");
const logger = require("./utils/logger");
const dbConnect = require("./config/dbConnect");
const app = require("./app");
const { startPurgeJob } = require("./utils/purgeDeletedPosts");

let server;
let isShuttingDown = false;

const start = async () => {
  await dbConnect();
  server = app.listen(config.port, "0.0.0.0", (err) => {
    if (err) throw err;
    logger.info(`Port running on ${config.port} ${config.nodeEnv}`);
  });

  startPurgeJob();
};

const shutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info(`${signal} received, shutting down...`);

  setTimeout(() => {
    logger.error("shutdown timed out, forcing exit...");
    process.exit(1);
  }, 20000).unref();

  server.close(async (err) => {
    if (err) {
      logger.error({ err }, "Error closing server");
      exitCode = 1;
    }

    try {
      await mongoose.connection.close();
    } catch (dbErr) {
      logger.error({ err: dbErr }, "Error closing database connection");
      exitCode = 1;
    }

    process.exit(exitCode);
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("uncaughtException", (err) => {
  logger.error({ err }, "uncaughtException");
  shutdown("uncaughtException", 1);
});

process.on("unhandledRejection", (err) => {
  logger.error({ err }, "unhandledRejection");
  shutdown("unhandledRejection", 1);
});

start().catch((err) => {
  logger.error({ err }, "Error starting server");
  process.exit(1);
});
