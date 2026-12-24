const Follow = require("../models/Follow");
const Notification = require("../models/Notification");
const User = require("../models/User");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");

//follow a user
const followUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  if (userId.equals(id)) throw new AppError("You cannot follow yourself", 400);

  const user = await User.findById(id);

  if (!user) throw new AppError("User not found", 404);

  const existingFollow = await Follow.findOne({
    follower: userId,
    following: id,
  });

  if (existingFollow)
    throw new AppError("You already follow this account", 409);

  const follow = await Follow.create({
    follower: userId,
    following: id,
  });

  await Notification.create({
    recipient: id,
    sender: userId,
    type: "follow",
  });

  res
    .status(201)
    .json({ status: "success", message: "User followed successfully", follow });
});

const unfollowUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const follow = await Follow.findOneAndDelete({
    follower: userId,
    following: id,
  });

  if (!follow) throw new AppError("You are not following this account", 404);

  await Notification.deleteOne({
    recipient: id,
    sender: userId,
    type: "follow",
  });

  res
    .status(200)
    .json({ status: "success", message: "User unfollowed successfully" });
});

module.exports = { followUser, unfollowUser };
