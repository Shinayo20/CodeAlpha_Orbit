const jwt = require("jsonwebtoken");
const config = require("../config/env");
const crypto = require("crypto");
const Refresh = require("../models/RefreshToken");

const isProd = config.nodeEnv === "production";

const signAccessToken = (userId) =>
  jwt.sign({ id: userId.toString() }, config.jwt.accessToken, {
    expiresIn: config.jwt.accessExpires,
  });

const signRefreshToken = (userId) =>
  jwt.sign({ id: userId.toString() }, config.jwt.refreshToken, {
    expiresIn: config.jwt.refreshExpires,
    jwtid: crypto.randomUUID(),
  });

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const makeRefreshToken = async (userId) => {
  const token = signRefreshToken(userId);
  const { exp } = jwt.decode(token);

  await Refresh.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(exp * 1000),
  });

  return token;
};

const baseCookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax",
  path: "/api/auth",
};

const refreshCookieOptions = {
  ...baseCookieOptions,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

module.exports = {
  signAccessToken,
  signRefreshToken,
  makeRefreshToken,
  hashToken,
  baseCookieOptions,
  refreshCookieOptions,
};
