const express = require("express");
const path = require("path");
const helmet = require("helmet");
const cors = require("cors");
const pinoHttp = require("pino-http");
const cookieParser = require("cookie-parser");
const logger = require("./utils/logger");
const corsOptions = require("./config/corsOptions");
const { rateLimiter } = require("./middlewares/rateLimiter");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cors(corsOptions));
app.use(
  pinoHttp({
    logger,
    autoLogging: { ignore: (req) => req.url === "/health" },
  }),
);
app.use(rateLimiter);
app.use(express.static(path.join(__dirname, "../Frontend")));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.use("/health", (req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});
app.use("/api/users", require("./routes/userRoutes"));
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/posts", require("./routes/postRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
