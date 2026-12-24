const { z } = require("zod");

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid object Id");

const commentIdParams = z.object({ id: objectId, commentId: objectId });

const commentBodyValidator = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(1000, "Comment is too long"),
});

module.exports = { commentIdParams, commentBodyValidator };
