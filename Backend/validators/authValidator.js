const { z } = require("zod");
const { name, email, password, phone } = require("./commonValidator");

const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username is too short")
  .max(30, "Username is too long")
  .regex(/^[a-z0-9_]+$/, "Only letters, numbers, and underscore are allowed");

const identifier = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Enter your email or username");

const loginPassword = z.string().min(1, "Password is required").max(72);

const registerValidator = z.object({
  name,
  username,
  password,
  email,
});

const loginValidator = z.object({
  identifier,
  password: loginPassword,
});

const changePasswordValidator = z.object({
  oldPassword: z.string().min(1, "Old password is required"),
  newPassword: password,
});

const verifyValidator = z.object({
  email: email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code sent to you"),
});

const resendValidator = z.object({ email: email });

const forgotValidator = z.object({ email });

const resetValidator = z.object({
  email,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code sent to you"),
  newPassword: password,
});

module.exports = {
  username,
  forgotValidator,
  resetValidator,
  registerValidator,
  loginValidator,
  changePasswordValidator,
  verifyValidator,
  resendValidator,
};
