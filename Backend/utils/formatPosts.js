const Reshare = require("../models/Reshare");
const Bookmark = require("../models/Bookmark");

const formatPosts = async (posts, userId) => {
  if (posts.length === 0) return [];

  const me = userId.toString();
  const postIds = posts.map((p) => p._id);

  const [reshares, bookmarks] = await Promise.all([
    Reshare.find({ user: userId, post: { $in: postIds } })
      .select("post")
      .lean(),
    Bookmark.find({ user: userId, post: { $in: postIds } })
      .select("post")
      .lean(),
  ]);

  const resharedIds = new Set(reshares.map((r) => r.post.toString()));
  const savedIds = new Set(bookmarks.map((b) => b.post.toString()));

  return posts.map((p) => {
    const likes = p.likesCount || [];
    const authorId = (p.author?._id ?? p.author).toString();

    return {
      ...p,
      likesCount: likes.length,
      isLiked: likes.some((id) => id.toString() === me),
      isReshared: resharedIds.has(p._id.toString()),
      isSaved: savedIds.has(p._id.toString()),
      isMine: authorId === me,
    };
  });
};

module.exports = formatPosts;
