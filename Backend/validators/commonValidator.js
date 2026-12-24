const { z } = require("zod");

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid object Id");

const idParams = z.object({ id: objectId });

const name = z
  .string()
  .trim()
  .min(2, "Name can't be less than 2 characters")
  .max(120, "Name is too long");

const password = z
  .string()
  .min(8, "Password can't be less than 8 characters")
  .max(72, "Password is too long");

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email"));

const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s+/g, ""))
  .pipe(
    z
      .string()
      .regex(/^(\+234|0)\d{10}$/, "Enter a valid Nigerian phone number"),
  );

module.exports = { idParams, name, password, email, pagination, phone };
