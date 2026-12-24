const mongoose = require("mongoose");

const reshareSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
  },
  { timestamps: true },
);

reshareSchema.index({ user: 1, post: 1 }, { unique: true });

module.exports = mongoose.model("Reshare", reshareSchema);
