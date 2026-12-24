const mongoose = require("mongoose");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Reshare = require("../models/Reshare");
const Notification = require("../models/Notification");
const Bookmark = require("../models/Bookmark");
const Like = require("../models/Like");
const Follow = require("../models/Follow");
const formatPosts = require("../utils/formatPosts");
const { getPagination } = require("../utils/pagination");
const {
  uploadToCloudinary,
  deleteFromCloudinary,
} = require("../utils/uploadToCloudinary");
const { removeFiles } = require("../middlewares/uploadMiddleware");

const createPost = asyncHandler(async (req, res) => {
  const { postBody } = req.body;
  const files = req.files || [];

  if (!postBody && files.length === 0) {
    throw new AppError("Post must have text or image", 400);
  }

  const media = [];

  try {
    for (const file of files) {
      media.push(await uploadToCloudinary(file));
    }

    const post = await Post.create({ author: req.user._id, postBody, media });
    res.status(201).json({ post });
  } catch (err) {
    await Promise.all(
      media.map((m) => deleteFromCloudinary(m.publicId, m.mediaType)),
    );
    throw err;
  } finally {
    removeFiles(files);
  }
});

const getMyPosts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const posts = await Post.find({ author: req.user._id })
    .populate("author", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  const hasMore = posts.length > limit;
  if (hasMore) posts.pop();

  res.status(200).json({
    page,
    limit,
    hasMore,
    posts: await formatPosts(posts, req.user._id),
  });
});

//get post of any single user (profile page)
const getUsersPosts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const posts = await Post.find({ author: req.params.id })
    .populate("author", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  const hasMore = posts.length > limit;
  if (hasMore) posts.pop();

  res.status(200).json({
    page,
    limit,
    hasMore,
    posts: await formatPosts(posts, req.user._id),
  });
});

//posts from people I follow (and my own), newest first
const getFollowingFeed = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const follows = await Follow.find({ follower: req.user._id })
    .select("following")
    .lean();
  const authors = [req.user._id, ...follows.map((f) => f.following)];

  const posts = await Post.find({ author: { $in: authors } })
    .populate("author", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  const hasMore = posts.length > limit;
  if (hasMore) posts.pop();

  res.status(200).json({
    page,
    limit,
    hasMore,
    posts: await formatPosts(posts, req.user._id),
  });
});

//feed everyone's posts, newest first
const getFeed = asyncHandler(async (req, res) => {
  const { page, skip, limit } = getPagination(req.query);

  const posts = await Post.find()
    .populate("author", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  const hasMore = posts.length > limit;
  if (hasMore) posts.pop();

  res.status(200).json({
    page,
    limit,
    hasMore,
    posts: await formatPosts(posts, req.user._id),
  });
});

//single post
const getSinglePost = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id)
    .populate("author", "name username photoUrl")
    .lean();
  if (!post) throw new AppError("Post not found", 404);

  const [formatted] = await formatPosts([post], req.user._id);

  res.status(200).json({ post: formatted });
});

const getRandomFeed = asyncHandler(async (req, res) => {
  const { limit } = getPagination(req.query);

  const seen = (req.query.seen ? req.query.seen.split(",") : [])
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  const posts = await Post.aggregate([
    { $match: { _id: { $nin: seen }, deletedAt: null } },
    { $sample: { size: limit } },
    {
      $lookup: {
        from: "users",
        localField: "author",
        foreignField: "_id",
        as: "author",
      },
    },
    { $unwind: "$author" },
    {
      $project: {
        postBody: 1,
        media: 1,
        likesCount: 1,
        commentsCount: 1,
        createdAt: 1,
        resharesCount: 1,
        "author._id": 1,
        "author.name": 1,
        "author.username": 1,
        "author.photoUrl": 1,
      },
    },
  ]);

  res.status(200).json({
    posts: await formatPosts(posts, req.user._id),
    hasMore: posts.length === limit,
  });
});

const updatePost = asyncHandler(async (req, res) => {
  const { postBody } = req.body;
  const { id } = req.params;

  const existing = await Post.findOne({ _id: id, author: req.user._id });
  if (!existing) throw new AppError("Post not found", 404);

  if (!postBody && existing.media.length === 0) {
    throw new AppError("A post without a media must have a text", 400);
  }

  existing.postBody = postBody;
  existing.isEdited = true;

  await existing.save();

  res.status(200).json({ post: existing });
});

const deletePost = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const post = await Post.findOneAndUpdate(
    { _id: id, author: req.user._id },
    { deletedAt: new Date() },
  );

  if (!post) throw new AppError("Post not found or not yours", 404);

  res.status(200).json({ message: "Post deleted" });
});

const deleteAllPosts = asyncHandler(async (req, res) => {
  const result = await Post.updateMany(
    { author: req.user._id, deletedAt: null },
    { deletedAt: new Date() },
  );

  res.status(200).json({
    message: "All posts moved to trash",
    deletedCount: result.modifiedCount,
  });
});

const getTrash = asyncHandler(async (req, res) => {
  const posts = await Post.find({
    author: req.user._id,
    deletedAt: { $ne: null },
  })
    .setOptions({ withDeleted: true })
    .sort({ deletedAt: -1 })
    .lean();

  res.status(200).json({ posts });
});

const restorePost = asyncHandler(async (req, res) => {
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, author: req.user._id, deletedAt: { $ne: null } },
    { deletedAt: null },
    { new: true },
  ).setOptions({ withDeleted: true });

  if (!post) throw new AppError("Post not in trash", 404);

  res.status(200).json({ post });
});

const permanentDeletePost = asyncHandler(async (req, res) => {
  const post = await Post.findOne({
    _id: req.params.id,
    author: req.user._id,
    deletedAt: { $ne: null },
  }).setOptions({ withDeleted: true });

  if (!post) throw new AppError("Post not in trash", 404);

  // remove media from cloudinary
  await Promise.all(
    (post.media || []).map((m) =>
      deleteFromCloudinary(m.publicId, m.mediaType),
    ),
  );

  const id = post._id;
  await Promise.all([
    Comment.deleteMany({ post: id }),
    Reshare.deleteMany({ post: id }),
    Notification.deleteMany({ post: id }),
    Bookmark.deleteMany({ post: id }),
    Like.deleteMany({ post: id }),
  ]);

  await Post.deleteOne({ _id: id }).setOptions({ withDeleted: true });

  res.status(200).json({ message: "Post permanently deleted" });
});

module.exports = {
  createPost,
  getMyPosts,
  getUsersPosts,
  getFeed,
  getFollowingFeed,
  getSinglePost,
  getRandomFeed,
  updatePost,
  deletePost,
  deleteAllPosts,
  getTrash,
  restorePost,
  permanentDeletePost,
};
