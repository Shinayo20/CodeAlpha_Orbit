const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { getPagination } = require("../utils/pagination");

//get my notifications (paginated, newest first)
const getNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const notifications = await Notification.find({ recipient: req.user._id })
    .populate("sender", "name username photoUrl")
    .populate("post", "postBody media")
    .populate("comment", "text")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  const hasMore = notifications.length > limit;
  if (hasMore) notifications.pop();

  res
    .status(200)
    .json({ status: "success", page, limit, hasMore, notifications });
});

//number for the red badge
const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({
    recipient: req.user._id,
    isRead: false,
  });

  res.status(200).json({ status: "success", count });
});

const markAsRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const notification = await Notification.findOneAndUpdate(
    { _id: id, recipient: userId },
    { isRead: true },
    { returnDocument: "after" },
  );

  if (!notification) throw new AppError("Notification not found", 404);

  res
    .status(200)
    .json({ status: "success", message: "Marked as read", notification });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const result = await Notification.updateMany(
    {
      recipient: userId,
      isRead: false,
    },
    { isRead: true },
  );

  res.status(200).json({
    status: "success",
    message: "All marked as read",
    modifiedCount: result.modifiedCount,
  });
});

//delete one notification
const deleteNotification = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const notification = await Notification.findOneAndDelete({
    _id: id,
    recipient: userId,
  });

  if (!notification) throw new AppError("Notification not found", 404);

  res.status(200).json({ status: "success", message: "Deleted successfully" });
});

//delete all notifications
const deleteAllNotifications = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const result = await Notification.deleteMany({
    recipient: userId,
  });

  res.status(200).json({
    status: "success",
    message: "All notifications deleted successfully",
    deletedCount: result.deletedCount,
  });
});

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllNotifications,
};
