const cron = require("node-cron");
const Post = require("../models/Post");
const Comment = require("../models/Comment");
const Reshare = require("../models/Reshare");
const Notification = require("../models/Notification");
const Bookmark = require("../models/Bookmark");
const Like = require("../models/Like");
const { deleteFromCloudinary } = require("./uploadToCloudinary");

const GRACE_MS = 30 * 24 * 60 * 60 * 1000;

const purgeDeletedposts = async () => {
  const cutoff = new Date(Date.now() - GRACE_MS);

  const posts = await Post.find({ deletedAt: { $lte: cutoff } })
    .setOptions({ withDeleted: true })
    .select("media")
    .lean();

  if (posts.length === 0) return;

  const files = posts.flatMap((p) => p.media);
  await Promise.all(
    files.map((m) => deleteFromCloudinary(m.publicId, m.mediaType)),
  );

  const ids = posts.map((p) => p._id);

  await Promise.all([
    Comment.deleteMany({ post: { $in: ids } }),
    Reshare.deleteMany({ post: { $in: ids } }),
    Notification.deleteMany({ post: { $in: ids } }),
    Bookmark.deleteMany({ post: { $in: ids } }),
    Like.deleteMany({ post: { $in: ids } }),
  ]);

  await Post.deleteMany({ _id: { $in: ids } });
};

//runs everyday at 3:00 AM
const startPurgeJob = () =>
  cron.schedule("0 3 * * *", () => purgeDeletedposts().catch(console.error));

module.exports = { startPurgeJob };
