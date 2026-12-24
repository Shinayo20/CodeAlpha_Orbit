require("dotenv").config();
const z = require("zod");

const schema = z.object({
  PORT: z.coerce.number().default(3500),
  NODE_ENV: z
    .enum(["production", "development", "test"])
    .default("development"),
  CLIENT_URL: z.url().default("http://localhost:5500"),
  MONGO_URI: z.string().min(1, "MONGO_URI is required"),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET is required"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET is required"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is require"),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),
});

const result = schema.safeParse(process.env);
if (!result.success) {
  const issues = result.error.issues
    .map((i) => `${i.path.join(".")} : ${i.message}`)
    .join("\n");
  console.log(`Invalid environment variable: \n${issues}`);
  process.exit(1);
}

const env = result.data;

module.exports = {
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  clientUrl: env.CLIENT_URL,
  mongoUri: env.MONGO_URI,
  jwt: {
    accessToken: env.JWT_ACCESS_SECRET,
    refreshToken: env.JWT_REFRESH_SECRET,
    accessExpires: "15m",
    refreshExpires: "7d",
  },
  cloudinary: {
    cloudinaryname: env.CLOUDINARY_CLOUD_NAME,
    cloudinaryApi: env.CLOUDINARY_API_KEY,
    cloudinarySecret: env.CLOUDINARY_API_SECRET,
  },
};
