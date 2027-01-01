const pino = require("pino");
const config = require("../config/env");

const isProd = config.nodeEnv === "production";

const logger = pino({
  level: isProd ? "info" : "debug",

  redact: [
    "req.headers.authorization",
    "req.headers.cookie",
    "res.headers['set-cookie']",
  ],
  transport: isProd ? undefined : { target: "pino-pretty" },
});

module.exports = logger;
