const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxLength: 120 },
    username: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true,
    },
    email: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      required: true,
    },
    password: { type: String, minLength: 8, select: false, required: true },
    role: { type: String, enum: ["admin", "user"], required: true },
    photoUrl: String,
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: false },
    verifyToken: { type: String, select: false },
    verifySentAt: { type: Date, select: false },
    verifyExpires: { type: Date, select: false },
    attempts: { type: Number, default: 0 },
    bio: { type: String, trim: true, maxLength: 160, default: "" },
    photoPublicId: { type: String, select: false },
    resetToken: { type: String, select: false },
    resetSentAt: { type: Date, select: false },
    resetExpires: { type: Date, select: false },
    resetAttempts: { type: Number, select: false, default: 0 },
  },
  { timestamps: true },
);

userSchema.index(
  { verifyExpires: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { isVerified: false } },
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (password) {
  return await bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);
