const { z } = require("zod");
const { idParams } = require("./commonValidator");

const createPostValidator = z.object({
  postBody: z.string().trim().max(2000, "Post is too long").optional(),
});

const updatePostValidator = z.object({
  postBody: z.string().trim().max(2000, "Post is too long"),
});

module.exports = { createPostValidator, updatePostValidator, idParams };
