const { z } = require("zod");
const AppError = require("../utils/AppError");

const validateSchema =
  (schema, source = "body") =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const message = result.error.issues
        .map((i) =>
          i.path.length > 1 ? `${i.path.join(".")}: ${i.message}` : i.message,
        )
        .join(", ");
      return next(new AppError(message, 400));
    }

    if (source === "body") {
      req.body = result.data;
    } else {
      req.valid = { ...req.valid, [source]: result.data };
    }

    next();
  };

module.exports = validateSchema;
