const mongoose = require("mongoose");

const postSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    postBody: { type: String, trim: true, maxlength: 2000 },
    isEdited: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    media: [
      {
        url: { type: String, required: true },
        mediaType: { type: String, enum: ["image", "video"], required: true },
        publicId: String,
      },
    ],
    resharesCount: { type: Number, default: 0 },
    likesCount: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    commentsCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });
postSchema.index({ deletedAt: 1 });

postSchema.pre("validate", function () {
  if (!this.postBody && !this.media?.length) {
    throw new Error("Post must have text or media");
  }
});

postSchema.pre(/^find/, function () {
  if (!this.getOptions().withDeleted) {
    this.where({ deletedAt: null });
  }
});

module.exports = mongoose.model("Post", postSchema);
