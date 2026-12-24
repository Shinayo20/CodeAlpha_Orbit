const cloudinary = require("../config/cloudinary").v2;

const uploadToCloudinary = async (file, folder = "posts") => {
  const isVideo = file.mimetype.startsWith("video");

  const result = await cloudinary.uploader.upload(file.path, {
    folder,
    resource_type: isVideo ? "video" : "image",
  });

  return {
    url: result.secure_url,
    mediaType: isVideo ? "video" : "image",
    publicId: result.public_id,
  };
};

const deleteFromCloudinary = (publicId, mediaType = "image") => {
  return cloudinary.uploader
    .destroy(publicId, { resource_type: mediaType })
    .catch((err) => console.log("cloudinary delete failed", err.message));
};

module.exports = { uploadToCloudinary, deleteFromCloudinary };

//mimetype is usually like this "video/mp4", "image/png" etc
