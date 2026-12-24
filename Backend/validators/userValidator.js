const { z } = require("zod");
const { name } = require("./commonValidator");
const { username } = require("./authValidator");

const updateProfileValidator = z.object({
  name: name.optional(),
  username: username.optional(),
  bio: z.string().trim().max(160, "Bio is too long").optional(),
});

module.exports = { updateProfileValidator };
