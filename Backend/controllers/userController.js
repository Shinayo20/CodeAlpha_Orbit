const User = require("../models/User");
const Post = require("../models/Post");
const Follow = require("../models/Follow");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { getPagination } = require("../utils/pagination");
const {
  uploadToCloudinary,
  deleteFromCloudinary,
} = require("../utils/uploadToCloudinary");
const { removeFiles } = require("../middlewares/uploadMiddleware");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/users/:id  (profile page)
const getProfile = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const user = await User.findOne({ _id: id, isActive: true, isVerified: true })
    .select("name username photoUrl bio createdAt")
    .lean();

  if (!user) throw new AppError("User not found", 404);

  const [followersCount, followingCount, postsCount, follows] =
    await Promise.all([
      Follow.countDocuments({ following: id }),
      Follow.countDocuments({ follower: id }),
      // countDocuments skips the find hook, so hide trashed posts here
      Post.countDocuments({ author: id, deletedAt: null }),
      Follow.exists({ follower: req.user._id, following: id }),
    ]);

  res.status(200).json({
    user: {
      ...user,
      followersCount,
      followingCount,
      postsCount,
      isFollowing: Boolean(follows),
      isMe: req.user._id.equals(id),
    },
  });
});

// PATCH /api/users/me  (name, username, bio)
const updateProfile = asyncHandler(async (req, res) => {
  if (Object.keys(req.body).length === 0) {
    throw new AppError("Nothing to update", 400);
  }

  try {
    const user = await User.findByIdAndUpdate(req.user._id, req.body, {
      returnDocument: "after",
      runValidators: true,
    }).select("name username photoUrl bio");

    res.status(200).json({ user });
  } catch (err) {
    if (err.code === 11000) throw new AppError("Username already taken", 409);
    throw err;
  }
});

// PATCH /api/users/me/avatar  (one image, field name: media)
const updateAvatar = asyncHandler(async (req, res) => {
  const files = req.files || [];
  let uploaded;

  try {
    if (files.length !== 1 || req.mediaType !== "image") {
      throw new AppError("Send exactly one image (field name: media)", 400);
    }

    uploaded = await uploadToCloudinary(files[0], "avatars");

    const user = await User.findById(req.user._id).select("+photoPublicId");
    const oldId = user.photoPublicId;

    user.photoUrl = uploaded.url;
    user.photoPublicId = uploaded.publicId;
    await user.save();

    if (oldId) await deleteFromCloudinary(oldId);

    res.status(200).json({
      user: { _id: user._id, username: user.username, photoUrl: user.photoUrl },
    });
  } catch (err) {
    if (uploaded) await deleteFromCloudinary(uploaded.publicId);
    throw err;
  } finally {
    removeFiles(files);
  }
});

// GET /api/users/:id/followers
const getFollowers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const rows = await Follow.find({ following: req.params.id })
    .populate("follower", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  res
    .status(200)
    .json({ page, limit, users: rows.map((r) => r.follower).filter(Boolean) });
});

// GET /api/users/:id/following
const getFollowing = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const rows = await Follow.find({ follower: req.params.id })
    .populate("following", "name username photoUrl")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  res
    .status(200)
    .json({ page, limit, users: rows.map((r) => r.following).filter(Boolean) });
});

// GET /api/users/search?q=ade
const searchUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "")
    .trim()
    .toLowerCase();

  if (q.length < 2) throw new AppError("Type at least 2 characters", 400);

  const safe = escapeRegex(q);

  const users = await User.find({
    isActive: true,
    isVerified: true,
    $or: [
      { username: { $regex: `^${safe}` } }, // uses the username index
      { name: { $regex: `^${safe}`, $options: "i" } },
    ],
  })
    .select("name username photoUrl")
    .limit(20)
    .lean();

  res.status(200).json({ users });
});

module.exports = {
  getProfile,
  updateProfile,
  updateAvatar,
  getFollowers,
  getFollowing,
  searchUsers,
  escapeRegex,
};
