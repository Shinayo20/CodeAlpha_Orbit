const cloudinary = require("cloudinary");
const config = require("./env");

cloudinary.config({
  cloud_name: config.cloudinary.cloudinaryname,
  api_key: config.cloudinary.cloudinaryApi,
  api_secret: config.cloudinary.cloudinarySecret,
  secure: true,
});

module.exports = cloudinary;
