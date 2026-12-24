const Comment = require("../models/Comment");
const Notification = require("../models/Notification");
const Post = require("../models/Post");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

const createComment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;
  const { text } = req.body;

  const post = await Post.findById(id);

  if (!post) throw new AppError("Post not found", 404);

  const comment = await Comment.create({
    user: userId,
    post: id,
    text,
  });

  await Post.updateOne({ _id: id }, { $inc: { commentsCount: 1 } });

  if (post.author.toString() !== userId.toString()) {
    await Notification.create({
      recipient: post.author,
      sender: userId,
      type: "comment",
      post: post._id,
      comment: comment._id,
    });
  }

  res.status(201).json({
    status: "success",
    message: "Comment created successfully",
    comment,
  });
});

const getComments = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const post = await Post.findById(id);

  if (!post) throw new AppError("Post not found", 404);

  const comments = await Comment.find({ post: id })
    .populate("user", "name username photoUrl")
    .sort({ createdAt: -1 });

  res.status(200).json({
    status: "success",
    results: comments.length,
    comments,
  });
});

const updateComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  const userId = req.user._id;
  const { text } = req.body;

  if (!text || !text.trim()) throw new AppError("Text is required", 400);

  const comment = await Comment.findById(commentId);

  if (!comment) throw new AppError("Comment not found", 404);

  if (comment.user.toString() !== userId.toString())
    throw new AppError("You are not authorize to do this", 403);

  comment.text = text.trim();

  await comment.save();

  res.status(200).json({
    status: "success",
    message: "Comment updated successfully",
    comment,
  });
});

const deleteComment = asyncHandler(async (req, res) => {
  const { commentId } = req.params;
  const userId = req.user._id;

  const comment = await Comment.findById(commentId);

  if (!comment) throw new AppError("Comment not found", 404);

  if (comment.user.toString() !== userId.toString()) {
    throw new AppError("You are not authorized to do this", 403);
  }

  await comment.deleteOne();
  await Notification.deleteOne({ comment: comment._id });

  await Post.updateOne({ _id: comment.post }, { $inc: { commentsCount: -1 } });

  res.status(200).json({
    status: "success",
    message: "Comment deleted successfully",
  });
});

module.exports = { createComment, getComments, updateComment, deleteComment };
