const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Refresh = require("../models/RefreshToken");
const {
  signAccessToken,
  makeRefreshToken,
  hashToken,
  baseCookieOptions,
  refreshCookieOptions,
} = require("../utils/tokens");
const {
  sendVerificationCode,
  sendResetCode,
  hashCode,
} = require("../utils/sendEmailCode");

const toSafeUser = (user) => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  photoUrl: user.photoUrl,
  bio: user.bio || "",
});

const sendAuth = async (res, user, status = 200) => {
  const refreshToken = await makeRefreshToken(user._id);
  res.cookie("refreshToken", refreshToken, refreshCookieOptions);
  res.status(status).json({
    token: signAccessToken(user._id),
    user: toSafeUser(user),
  });
};

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 2 * 60 * 1000;

const DUMMY_HASH = bcrypt.hashSync("safe-timing-dummy", 12);

const register = asyncHandler(async (req, res) => {
  const { name, email, username, password } = req.body;

  let user = await User.findOne({ email }).select("+verifySentAt");

  if (user?.isVerified) {
    throw new AppError("Email already registered", 409); //conflict
  }

  if (
    user?.verifySentAt &&
    Date.now() - user.verifySentAt.getTime() < RESEND_COOLDOWN_MS
  ) {
    throw new AppError("Please wait 2 minutes before trying again", 429);
  }

  if (user) {
    user.name = name;
    user.username = username;
    user.password = password;
  } else {
    user = new User({ name, email, password, username, role: "user" });
  }

  await sendVerificationCode(user);

  res.status(201).json({ message: "Code sent, check your email" });
});

const verify = asyncHandler(async (req, res) => {
  const { email, code } = req.body;

  const user = await User.findOneAndUpdate(
    {
      email,
      isVerified: false,
      verifyExpires: { $gt: new Date() },
      attempts: { $lt: 5 },
    },
    { $inc: { attempts: 1 } },
  ).select("+verifyToken");

  if (!user || user.verifyToken !== hashCode(code)) {
    throw new AppError("Invalid or expired code", 400);
  }

  await User.updateOne(
    { _id: user._id },
    {
      $set: { isVerified: true },
      $unset: {
        verifyToken: 1,
        verifyExpires: 1,
        attempts: 1,
        verifySentAt: 1,
      },
    },
  );

  await sendAuth(res, user); //User verified keep em login
});

const resend = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email, isVerified: false }).select(
    "+verifySentAt",
  );

  const sentRecently =
    user?.verifySentAt &&
    Date.now() - user.verifySentAt.getTime() < RESEND_COOLDOWN_MS;

  if (user && !sentRecently) {
    await sendVerificationCode(user);
  }

  res.json({ message: "A new activation link has been sent" });
});

const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;

  const user = await User.findOne({
    $or: [{ email: identifier }, { username: identifier }],
  }).select("+password");

  const ok = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH);

  if (!user || !ok) throw new AppError("Invalid credentials", 401);
  if (!user.isActive) throw new AppError("Account disabled", 403);
  if (!user.isVerified) throw new AppError("Verify your email", 401);

  await sendAuth(res, user);
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;

  if (!token) {
    throw new AppError("No refresh token, please log in", 401);
  }

  const reject = (message) => {
    res.clearCookie("refreshToken", baseCookieOptions);
    throw new AppError(message, 401);
  };

  // Atomically consume the refresh token.
  // Only one concurrent request can successfully consume it.
  const storedToken = await Refresh.findOneAndDelete({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });

  if (!storedToken) {
    return reject("Invalid or expired refresh token");
  }

  const user = await User.findById(storedToken.user);

  if (!user) {
    return reject("User no longer exists");
  }

  if (!user.isActive) {
    return reject("Account disabled");
  }

  if (!user.isVerified) {
    return reject("Please verify your email");
  }

  // Issue a new access token and refresh token.
  await sendAuth(res, user);
});

const logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    await Refresh.deleteOne({ tokenHash: hashToken(token) });
  }
  res.clearCookie("refreshToken", baseCookieOptions);
  res.json({ message: "Logged out" });
});

const logoutAll = asyncHandler(async (req, res) => {
  await Refresh.deleteMany({ user: req.user._id });
  res.clearCookie("refreshToken", baseCookieOptions);
  res.json({ message: "Logged out of all devices" });
});

const me = asyncHandler(async (req, res) => {
  res.json({ user: toSafeUser(req.user) });
});

const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select("+password");

  if (!user || !(await user.comparePassword(oldPassword))) {
    throw new AppError("Invalid password", 400);
  }

  user.password = newPassword;
  await user.save();

  await Refresh.deleteMany({ user: user._id }); // Log out of all devices
  await sendAuth(res, user); //Stay logged in on the current device
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email, isVerified: true }).select(
    "+resetSentAt",
  );

  const sentRecently =
    user?.resetSentAt &&
    Date.now() - user.resetSentAt.getTime() < RESEND_COOLDOWN_MS;

  if (user && !sentRecently) {
    await sendResetCode(user);
  }

  // same reply whether the email exists or not
  res.json({ message: "Code has been sent" });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;

  const user = await User.findOneAndUpdate(
    {
      email,
      resetExpires: { $gt: new Date() },
      resetAttempts: { $lt: 5 },
    },
    { $inc: { resetAttempts: 1 } },
  ).select("+resetToken +resetExpires");

  if (!user || user.resetToken !== hashCode(code)) {
    throw new AppError("Invalid or expired code", 400);
  }

  user.password = newPassword;
  user.resetToken = undefined;
  user.resetExpires = undefined;
  user.resetSentAt = undefined;
  user.resetAttempts = undefined;
  await user.save();

  await Refresh.deleteMany({ user: user._id }); // log out every device

  res.json({ message: "Password updated, please log in" });
});

module.exports = {
  forgotPassword,
  resetPassword,
  register,
  verify,
  resend,
  refresh,
  login,
  logout,
  logoutAll,
  me,
  changePassword,
};
