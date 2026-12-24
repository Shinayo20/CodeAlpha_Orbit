const Bookmark = require("../models/Bookmark");
const Post = require("../models/Post");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const formatPosts = require("../utils/formatPosts");
const { getPagination } = require("../utils/pagination");

const savePost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const post = await Post.findById(id);
  if (!post) throw new AppError("Post not found", 404);

  try {
    await Bookmark.create({ user: req.user._id, post: id });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(200).json({ message: "Already saved", isSaved: true });
    }
    throw err;
  }

  res.status(201).json({ message: "Post saved", isSaved: true });
});

const unsavePost = asyncHandler(async (req, res) => {
  const result = await Bookmark.deleteOne({
    user: req.user._id,
    post: req.params.id,
  });

  if (result.deletedCount === 0) {
    throw new AppError("Bookmark not found", 404);
  }

  res.status(200).json({ message: "Post removed from saved", isSaved: false });
});

const getSavedPosts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const rows = await Bookmark.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .populate({
      path: "post",
      populate: { path: "author", select: "name username photoUrl" },
    })
    .lean();

  const hasMore = rows.length > limit;
  if (hasMore) rows.pop();

  const posts = rows.map((r) => r.post).filter((p) => p && !p.deletedAt);

  res.status(200).json({
    page,
    limit,
    hasMore,
    posts: await formatPosts(posts, req.user._id),
  });
});

module.exports = { savePost, unsavePost, getSavedPosts };
