const config = require("../config/env");
const logger = require("../utils/logger");
const AppError = require("../utils/AppError");

const notFound = (req, res, next) => {
  return next(
    new AppError(`Route not found ${req.method} ${req.originalUrl}`, 404),
  );
};

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (err.name === "CastError") error = new AppError("Invalid ID", 400);
  if (err.code === 11000) error = new AppError("Resource already exists", 409);
  if (err.name === "ValidationError")
    error = new AppError(
      Object.values(err.errors)
        .map((e) => e.message)
        .join(", "),
      400,
    );
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    error = new AppError("Invalid or expired token", 401);
  }
  if (err.name === "MulterError") {
    error =
      err.code === "LIMIT_FILE_SIZE"
        ? new AppError("File too large max 2MB", 413)
        : new AppError("Invalid Upload", 400);
  }
  if (err.type === "entity.parse.failed")
    error = new AppError("Invalid JSON", 400);
  if (err.type === "entity.too.large")
    error = new AppError("Request too large", 413);

  if (err.message === "Not allowed by CORS")
    error = new AppError("Origin not allowed", 403);

  const statusCode = error.statusCode || 500;

  if (statusCode >= 500) (req.log || logger).error({ err }, "Unhandled error");

  res.status(statusCode).json({
    message: error.isOperational ? error.message : "Internal server error",
    ...(config.nodeEnv === "development" && { stack: err.stack }),
  });
};

module.exports = { notFound, errorHandler };
