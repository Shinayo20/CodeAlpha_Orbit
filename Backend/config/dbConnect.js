const mongoose = require("mongoose");
const config = require("./env");
const logger = require("../utils/logger");

const connectDB = async () => {
  try {
    await mongoose.connect(config.mongoUri);
    logger.info("MongoDB Connected");
  } catch (error) {
    logger.error(`Failed to connect to DB : ${error}`);
    process.exit(1);
  }
};

module.exports = connectDB;
