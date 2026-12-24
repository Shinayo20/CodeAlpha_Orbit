# Orbit API

The backend for **Orbit**, a social network where people post text, photos and short videos, follow each other, like, comment, reshare and get notified about it all.

It is a REST API built with Node.js, Express and MongoDB. It was built for the CodeAlpha Full Stack Development internship (social media task), and I tested the routes by hand while building it.

The frontend that talks to this API lives in the `Frontend` folder next to this one.

## What it can do

**Accounts**

- Sign up with name, username, email and password
- Email verification with a 6-digit code (expires after 10 minutes, 5 tries, and you can ask for a new one every 2 minutes)
- Log in with either your email or your username
- Forgot password and reset password, also by emailed code
- Change password, log out, or log out of every device at once
- Admin account created by a seed script

**Posts**

- Text posts, photo posts (up to 10 images) or one video per post
- Edit the text of a post (photos and videos can't be swapped, same as most apps)
- Three feeds: newest first, people you follow, and a random "discover" feed
- Delete sends a post to the trash. You get 30 days to restore it, then a nightly job removes it for good, along with its files, comments, reshares and notifications
- Delete a post forever right away, or move all your posts to the trash at once
- Save posts to read later

**Social**

- Like, comment (add, edit, delete) and reshare
- Follow and unfollow, with follower and following lists
- Profiles with post, follower and following counts, bio and avatar
- Search people by name or username
- Notifications for likes, comments, reshares and follows, with read and delete options

## Built with

| What                             | Used for                                  |
| -------------------------------- | ----------------------------------------- |
| Express 5                        | Web framework                             |
| MongoDB and Mongoose 9           | Database                                  |
| Zod                              | Validating everything that comes in       |
| JWT and bcryptjs                 | Login tokens and password hashing         |
| Cloudinary                       | Storing images and videos                 |
| Multer                           | Receiving file uploads                    |
| Nodemailer (Gmail)               | Sending verification and reset codes      |
| node-cron                        | The nightly clean-up of old trashed posts |
| Helmet, CORS, express-rate-limit | Basic security                            |
| Pino                             | Logging                                   |

## Getting started

You need Node.js 20 or newer, a MongoDB database (a free MongoDB Atlas cluster works well), a Cloudinary account and a Gmail account with an app password.

```bash
cd Backend
npm install
cp .env.example .env     # then fill in your own values
npm run dev
```

The API starts on `http://localhost:3500`. Open `/health` to check it is alive.

### Environment variables

Copy `.env.example` to `.env` and fill these in. Never commit `.env`.

| Variable                                                               | What it is                                                                        |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `PORT`                                                                 | Port to run on (default 3500)                                                     |
| `NODE_ENV`                                                             | `development` or `production`                                                     |
| `CLIENT_URL`                                                           | Where your frontend runs, for CORS (default `http://localhost:5500`)              |
| `MONGO_URI`                                                            | Your MongoDB connection string                                                    |
| `JWT_ACCESS_SECRET`                                                    | Long random string, at least 32 characters                                        |
| `JWT_REFRESH_SECRET`                                                   | A different long random string, at least 32 characters                            |
| `EMAIL_USER`                                                           | Gmail address that sends the codes                                                |
| `EMAIL_PASS`                                                           | A Gmail **app password** (needs 2-step verification on), not your normal password |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | From your Cloudinary dashboard                                                    |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                          | Used only by the admin seed script                                                |

To make a random secret, run `node`, then paste `require('crypto').randomBytes(64).toString('hex')`.

### Scripts

| Command              | What it does                                               |
| -------------------- | ---------------------------------------------------------- |
| `npm run dev`        | Starts the server with auto-restart (nodemon)              |
| `npm start`          | Starts the server normally                                 |
| `npm run seed:admin` | Creates the first admin account from your `ADMIN_*` values |

## How login works

- Logging in returns a short-lived **access token** (15 minutes). The frontend sends it as `Authorization: Bearer <token>`.
- It also sets a **refresh token** (7 days) in an HttpOnly cookie that JavaScript can't read.
- When the access token runs out, the frontend calls `POST /api/auth/refresh`. The old refresh token is deleted and a new pair is issued, so a stolen refresh token only works once.
- Refresh tokens are stored hashed in the database, and passwords and email codes are hashed too.

## API reference

Every route starts with `/api`. Everything except the auth routes marked "public" needs a logged-in user.

### Auth: `/api/auth`

| Method | Route              | What it does                                                         |
| ------ | ------------------ | -------------------------------------------------------------------- |
| POST   | `/register`        | Create an account and email a code (public)                          |
| POST   | `/verify`          | Confirm the code and log in (public)                                 |
| POST   | `/resend`          | Send a new code (public)                                             |
| POST   | `/login`           | Log in with `identifier` (email or username) and `password` (public) |
| POST   | `/refresh`         | Get a new access token using the cookie (public)                     |
| POST   | `/forgot-password` | Email a reset code (public)                                          |
| POST   | `/reset-password`  | Set a new password with the code (public)                            |
| POST   | `/logout`          | Log out of this device                                               |
| POST   | `/logout-all`      | Log out of every device                                              |
| GET    | `/me`              | The logged-in user                                                   |
| PATCH  | `/change-password` | Change your password                                                 |

### Posts: `/api/posts`

| Method         | Route                      | What it does                                                      |
| -------------- | -------------------------- | ----------------------------------------------------------------- |
| POST           | `/`                        | Create a post (`postBody` text and/or files in the `media` field) |
| GET            | `/`                        | Random discover feed                                              |
| GET            | `/latest`                  | Everyone's posts, newest first                                    |
| GET            | `/following`               | Posts from you and the people you follow                          |
| GET            | `/mine`                    | Your own posts                                                    |
| GET            | `/saved`                   | Posts you saved                                                   |
| GET            | `/trash`                   | Your trashed posts                                                |
| GET            | `/:id`                     | One post                                                          |
| PATCH          | `/:id`                     | Edit the text of your post                                        |
| DELETE         | `/:id`                     | Move your post to the trash                                       |
| PATCH          | `/:id/restore`             | Bring a post back from the trash                                  |
| DELETE         | `/:id/permanent`           | Delete a trashed post forever                                     |
| DELETE         | `/`                        | Move all your posts to the trash                                  |
| POST / DELETE  | `/:id/like`                | Like or unlike                                                    |
| POST / DELETE  | `/:id/reshare`             | Reshare or undo                                                   |
| POST / DELETE  | `/:id/save`                | Save or unsave                                                    |
| GET / POST     | `/:id/comments`            | List or add comments                                              |
| PATCH / DELETE | `/:id/comments/:commentId` | Edit or delete your comment                                       |

List routes accept `?page=1&limit=20` (limit is capped at 50) and return `hasMore`, so the frontend knows when to stop loading.

### Users: `/api/users`

| Method | Route            | What it does                                           |
| ------ | ---------------- | ------------------------------------------------------ |
| GET    | `/search?q=ade`  | Search by name or username                             |
| PATCH  | `/me`            | Update your name, username or bio                      |
| PATCH  | `/me/avatar`     | Change your profile picture (one image, field `media`) |
| GET    | `/:id`           | A profile with counts and whether you follow them      |
| GET    | `/:id/posts`     | That user's posts                                      |
| GET    | `/:id/followers` | Their followers                                        |
| GET    | `/:id/following` | Who they follow                                        |
| POST   | `/:id/follow`    | Follow                                                 |
| DELETE | `/:id/unfollow`  | Unfollow                                               |

### Notifications: `/api/notifications`

| Method | Route         | What it does                     |
| ------ | ------------- | -------------------------------- |
| GET    | `/`           | Your notifications, newest first |
| PATCH  | `/read-all`   | Mark all as read                 |
| PATCH  | `/:id/read`   | Mark one as read                 |
| DELETE | `/:id/delete` | Delete one                       |
| DELETE | `/delete-all` | Delete all                       |

## Upload rules

- Allowed: JPEG, PNG and WebP images, and MP4, MOV and WebM videos
- Up to 10 files per post, but either images **or** one video, not both
- Images up to 5 MB, videos up to 50 MB
- The server checks the real contents of each file, not just its name, so a renamed `.exe` is rejected

## Other limits

- Posts: 2,000 characters. Comments: 1,000. Bio: 160.
- Rate limits: 500 requests per hour overall, 20 login or register attempts per 30 minutes, 10 email-sending requests per 30 minutes
- Accounts that never verify their email are deleted automatically when the code expires

## Project structure

```
Backend/
├── app.js            Express setup and routes
├── server.js         Starts the server, the nightly job and clean shutdown
├── config/           Environment, database, CORS, Cloudinary
├── models/           Mongoose schemas (User, Post, Comment, Follow, ...)
├── controllers/      The logic for each route
├── routes/           URLs mapped to controllers
├── middlewares/      Auth, validation, uploads, rate limits, errors
├── validators/       Zod schemas for incoming data
├── utils/            Tokens, emails, pagination, Cloudinary helpers, purge job
└── script/           seedAdmin.js
```

## Deploying

1. Put the API on a host such as Render or Railway and set every environment variable above, with `NODE_ENV=production`.
2. Set `CLIENT_URL` to the exact address of your deployed frontend, for example `https://orbit.example.com`, with no trailing slash. CORS only allows that address and `http://localhost:5500`.
3. Use HTTPS on both the API and the frontend. In production the refresh cookie is marked `Secure` and `SameSite=None` so it works across two domains, and browsers only accept that over HTTPS.
4. Run `npm run seed:admin` once if you want an admin account.

## Good to know

- Trashed posts are hidden from every feed and profile, and stay in the database for 30 days. The cleanup runs every day at 3:00 AM server time.
- Gmail limits how many emails you can send per day, which is fine for a project like this but not for a real launch. A service like Resend or Brevo would be the next step.
- Real-time features such as chat and live notifications are not included. Notifications update when the page asks for them.
