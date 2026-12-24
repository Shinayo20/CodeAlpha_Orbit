const multer = require("multer");
const fs = require("fs");
const os = require("os");
const AppError = require("../utils/AppError");

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
const ALLOWED = [...IMAGE_TYPES, ...VIDEO_TYPES];

const MAX_FILES = 10;
const MAX_VIDEOS = 1;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;

//First step = nulter read the upload and apply necessary limit
const multerMedia = multer({
  storage: multer.diskStorage({ destination: os.tmpdir() }),
  limits: { fileSize: MAX_VIDEO_SIZE, files: MAX_FILES },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED.includes(file.mimetype)) {
      return cb(new AppError("File not supported", 415), false);
    }
    cb(null, true);
  },
}).array("media", MAX_FILES);

//read the first 12 bytes of a file saved on disk
const readHeader = (path) => {
  const fd = fs.openSync(path, "r");
  const buf = Buffer.alloc(12);
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  return buf;
};

const removeFiles = (files = []) => {
  files.forEach((f) => fs.unlink(f.path, () => {}));
};

//step 2 = check the first bytes of the images because mimetype can be faked
const isImageReal = (buf) => {
  if (!buf || buf.length < 12) return false;

  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const png = buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const webp =
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP";

  return jpeg || png || webp;
};

const isVideoReal = (buf) => {
  if (!buf || buf.length < 12) return false;

  const mp4OrMov = buf.subarray(4, 8).toString("ascii") === "ftyp";
  const webm =
    buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;

  return mp4OrMov || webm;
};

//step 3 = the actual middleware i put on the route.
// required true = at least one image must be sent and request false = images are optional

const buildUpload =
  ({ required }) =>
  (req, res, next) => {
    multerMedia(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === "LIMIT_FILE_SIZE"
            ? "File is too large (images 5MB, videos 50MB max)"
            : `You can upload at most ${MAX_FILES} files (field name: media)`;
        return next(new AppError(message, 400));
      }
      if (err) return next(err);

      if (!req.files || req.files.length === 0) {
        if (required) {
          return next(
            new AppError("No media uploaded (field name: media)", 400),
          );
        }
        return next();
      }

      const images = req.files.filter((f) => IMAGE_TYPES.includes(f.mimetype));
      const videos = req.files.filter((f) => VIDEO_TYPES.includes(f.mimetype));

      if (images.length && videos.length) {
        removeFiles(req.files);
        return next(
          new AppError("You can only upload only one video per post", 400),
        );
      }

      if (videos.length > MAX_VIDEOS) {
        removeFiles(req.files);
        return next(
          new AppError("You can upload only one video per post", 400),
        );
      }

      if (images.some((f) => f.size > MAX_IMAGE_SIZE)) {
        removeFiles(req.files);
        return next(new AppError("Each image must be 5MB or less", 413));
      }

      const allReal = req.files.every((f) => {
        const header = readHeader(f.path);
        return IMAGE_TYPES.includes(f.mimetype)
          ? isImageReal(header)
          : isVideoReal(header);
      });

      if (!allReal) {
        removeFiles(req.files);
        return next(
          new AppError("One or more files are not valid images or videos", 415),
        );
      }

      req.mediaType = videos.length ? "video" : "image";
      next();
    });
  };

module.exports = {
  requiredMediaUpload: buildUpload({ required: true }),
  optionalMediaUpload: buildUpload({ required: false }),
  removeFiles,
};
