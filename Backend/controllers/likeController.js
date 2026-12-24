const Post = require("../models/Post");
const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const likePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const post = await Post.findOneAndUpdate(
    { _id: id, likesCount: { $ne: userId } },
    { $addToSet: { likesCount: userId } },
    { new: true },
  );

  if (!post) {
    const existing = await Post.findById(id);
    if (!existing) throw new AppError("Post not found", 404);

    return res.status(200).json({
      message: "You already liked this post",
      likesCount: existing.likesCount.length,
    });
  }

  if (post.author.toString() !== userId.toString()) {
    await Notification.create({
      recipient: post.author,
      sender: userId,
      type: "like",
      post: post._id,
    });
  }

  res.status(200).json({
    message: "Post liked successfully",
    likesCount: post.likesCount.length,
  });
});

const unlikePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const post = await Post.findByIdAndUpdate(
    id,
    { $pull: { likesCount: userId } },
    { returnDocument: "after" },
  );

  if (!post) throw new AppError("Post not found", 404);

  await Notification.deleteOne({ sender: userId, post: id, type: "like" });

  res.status(200).json({
    message: "Post unliked successfully",
    likesCount: post.likesCount.length,
  });
});

module.exports = { likePost, unlikePost };
