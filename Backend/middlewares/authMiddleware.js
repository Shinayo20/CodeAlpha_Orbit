const User = require("../models/User");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const jwt = require("jsonwebtoken");
const config = require("../config/env");

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError("Please log in", 401);
  }

  const token = header.split(" ")[1];

  let payload;

  try {
    payload = jwt.verify(token, config.jwt.accessToken);
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }

  const user = await User.findById(payload.id);

  if (!user || !user.isActive) {
    throw new AppError("Account does not exist, please create an account", 401);
  }

  req.user = user;

  next();
});

const restrictTo =
  (...roles) =>
  (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new AppError("You do not permission to do this", 403)); //Forbidden
    }

    next();
  };

module.exports = { protect, restrictTo };
