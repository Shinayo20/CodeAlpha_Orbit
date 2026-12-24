const mongoose = require("mongoose");
const config = require("../config/env");
const User = require("../models/User");

async function seedAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  try {
    await mongoose.connect(config.mongoUri);

    if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
      console.log(
        "Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD in .env first",
      );
      return;
    }

    const email = ADMIN_EMAIL.toLowerCase();
    const userExist = await User.findOne({ email });

    if (userExist) {
      console.log("Admin already exists!");
    } else {
      await User.create({
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        username: "admin001",
        role: "admin",
        isVerified: true,
      });
      console.log("Admin created!");
    }
  } catch (error) {
    console.log(`Unable to create admin: ${error}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin();
