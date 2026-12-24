const config = require("./env");

const allowedOrigins = [config.clientUrl, "http://localhost:5500"];

const corsOptions = {
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return cb(null, true);
    }

    return cb(new Error("Not allowed by CORS"));
  },

  credentials: true,
};

module.exports = corsOptions;
