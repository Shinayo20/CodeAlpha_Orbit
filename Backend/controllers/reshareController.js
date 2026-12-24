const Post = require("../models/Post");
const Notification = require("../models/Notification");
const Reshare = require("../models/Reshare");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const resharePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const post = await Post.findById(id);

  if (!post) throw new AppError("Post not found", 404);

  let reshare;

  try {
    reshare = await Reshare.create({
      user: userId,
      post: id,
    });
  } catch (err) {
    if (err.code === 11000)
      throw new AppError("You already reshared this post", 409);
    throw err;
  }

  await Post.updateOne({ _id: id }, { $inc: { resharesCount: 1 } });

  if (post.author.toString() !== userId.toString()) {
    await Notification.create({
      recipient: post.author,
      sender: userId,
      type: "reshare",
      post: post._id,
    });
  }

  res.status(201).json({
    status: "success",
    message: "Post reshared successfully",
    reshare,
  });
});

const unresharePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const post = await Post.findById(id);

  if (!post) throw new AppError("Post not found", 404);

  const reshare = await Reshare.findOneAndDelete({
    user: userId,
    post: id,
  });

  if (!reshare) throw new AppError("Not found", 404);

  await Notification.deleteOne({ sender: userId, post: id, type: "reshare" });

  await Post.updateOne(
    { _id: id, resharesCount: { $gt: 0 } },
    { $inc: { resharesCount: -1 } },
  );

  res.status(200).json({
    status: "success",
    message: "Reshare removed successfully",
  });
});
module.exports = { resharePost, unresharePost };
