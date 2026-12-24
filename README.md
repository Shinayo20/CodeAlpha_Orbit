# Orbit – Full-Stack Social Media Application

Orbit is a full-stack social networking application where users can share text, photos, and short videos, connect with other users, and interact through likes, comments, reshares, and notifications.

Built as part of the **CodeAlpha Full Stack Development Internship**, Orbit provides a responsive social media experience with secure authentication, media uploads, personalized feeds, and user profiles.

## Features

### Authentication and Account Management

- User registration with email verification using a 6-digit code.
- Login using email or username.
- Secure password hashing with bcrypt.
- JWT-based authentication.
- Automatic access token refresh using HttpOnly cookies.
- Forgot password and password reset functionality.
- Change password and logout from individual or all devices.

### Posts and Content Management

- Create text posts.
- Upload up to 10 images per post.
- Upload short videos.
- Preview media before publishing.
- Edit post text.
- Delete posts with a 30-day recovery period.
- Restore deleted posts or permanently delete them.
- Save posts for later.

### Social Interactions

- Like and unlike posts.
- Comment, edit comments, and delete comments.
- Reshare and undo reshares.
- Follow and unfollow users.
- View followers and following lists.
- Explore and search for users.

### Feeds and Notifications

- For You feed.
- Following feed.
- Discover feed.
- Paginated feeds with a Load More feature.
- Notifications for likes, comments, reshares, and follows.
- Mark notifications as read or delete them.

### User Profiles

- View user profiles.
- Edit names, usernames, and bios.
- Upload and change profile pictures.
- View post, follower, and following counts.

### Responsive Design

- Mobile-friendly interface.
- Responsive navigation.
- Bottom navigation bar on smaller screens.
- Designed for desktop and mobile devices.

## Technology Stack

| Technology         | Purpose                               |
| ------------------ | ------------------------------------- |
| HTML5              | Frontend structure                    |
| CSS3               | Styling and responsive design         |
| JavaScript         | Frontend functionality                |
| Node.js            | Backend runtime                       |
| Express 5          | REST API framework                    |
| MongoDB            | Database                              |
| Mongoose 9         | Database modeling                     |
| JWT                | Authentication                        |
| bcryptjs           | Password hashing                      |
| Zod                | Request validation                    |
| Cloudinary         | Image and video storage               |
| Multer             | File uploads                          |
| Nodemailer         | Email verification and password reset |
| Helmet             | HTTP security headers                 |
| CORS               | Cross-origin resource sharing         |
| express-rate-limit | Rate limiting                         |
| Pino               | Application logging                   |
| node-cron          | Scheduled cleanup tasks               |

## Project Structure

```text
Orbit/
│
├── Backend/
│   ├── config/
│   ├── controllers/
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── script/
│   ├── utils/
│   ├── validators/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── Frontend/
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── api.js
│   │   └── app.js
│   ├── images/
│   ├── index.html
│   ├── favicon.svg
│   └── logo.svg
│
├── .gitignore
├── LICENSE
└── README.md
```

## Getting Started

### Prerequisites

Before running Orbit locally, make sure you have:

- Node.js 20 or newer.
- MongoDB database (MongoDB Atlas recommended).
- Cloudinary account.
- Gmail account with a configured App Password.

### 1. Clone the Repository

```bash
git clone https://github.com/Shinayo20/CodeAlpha_Orbit.git
```

```bash
cd CodeAlpha_Orbit
```

### 2. Set Up the Backend

Navigate into the backend directory:

```bash
cd Backend
```

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the environment variables in `.env`.

Start the development server:

```bash
npm run dev
```

The backend runs by default at:

```text
http://localhost:3500
```

Health check:

```text
http://localhost:3500/health
```

### 3. Set Up the Frontend

Open the `Frontend` folder in VS Code.

Run `index.html` using Live Server.

The default frontend address is:

```text
http://localhost:5500
```

**Important:** Use `localhost` instead of `127.0.0.1` to ensure the authentication cookie works consistently during local development.

The frontend uses plain HTML, CSS, and JavaScript. No frontend installation or build process is required.

## Environment Variables

Create a `.env` file inside the `Backend` directory.

| Variable                | Description                                   |
| ----------------------- | --------------------------------------------- |
| `PORT`                  | Backend port (default: 3500)                  |
| `NODE_ENV`              | Application environment                       |
| `CLIENT_URL`            | Frontend origin allowed by CORS               |
| `MONGO_URI`             | MongoDB connection string                     |
| `JWT_ACCESS_SECRET`     | Access token secret (at least 32 characters)  |
| `JWT_REFRESH_SECRET`    | Refresh token secret (at least 32 characters) |
| `EMAIL_USER`            | Gmail address used for sending emails         |
| `EMAIL_PASS`            | Gmail App Password                            |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name                         |
| `CLOUDINARY_API_KEY`    | Cloudinary API key                            |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret                         |
| `ADMIN_NAME`            | Initial administrator name                    |
| `ADMIN_EMAIL`           | Initial administrator email                   |
| `ADMIN_PASSWORD`        | Initial administrator password                |

Never commit your `.env` file or expose credentials publicly.

Generate secure JWT secrets using Node.js:

```javascript
require("crypto").randomBytes(64).toString("hex");
```

## API Documentation

All API endpoints are prefixed with `/api`.

### Authentication – `/api/auth`

| Method | Endpoint           | Description              |
| ------ | ------------------ | ------------------------ |
| POST   | `/register`        | Register a new account   |
| POST   | `/verify`          | Verify email code        |
| POST   | `/resend`          | Resend verification code |
| POST   | `/login`           | Authenticate user        |
| POST   | `/refresh`         | Refresh access token     |
| POST   | `/forgot-password` | Request password reset   |
| POST   | `/reset-password`  | Reset password           |
| POST   | `/logout`          | Logout                   |
| POST   | `/logout-all`      | Logout all devices       |
| GET    | `/me`              | Get authenticated user   |
| PATCH  | `/change-password` | Change password          |

### Posts – `/api/posts`

| Method         | Endpoint                   | Description              |
| -------------- | -------------------------- | ------------------------ |
| POST           | `/`                        | Create a post            |
| GET            | `/`                        | Discover feed            |
| GET            | `/latest`                  | Latest posts             |
| GET            | `/following`               | Following feed           |
| GET            | `/mine`                    | User's posts             |
| GET            | `/saved`                   | Saved posts              |
| GET            | `/trash`                   | Trashed posts            |
| GET            | `/:id`                     | Get a post               |
| PATCH          | `/:id`                     | Edit post                |
| DELETE         | `/:id`                     | Move post to trash       |
| PATCH          | `/:id/restore`             | Restore post             |
| DELETE         | `/:id/permanent`           | Permanently delete post  |
| DELETE         | `/`                        | Move all posts to trash  |
| POST / DELETE  | `/:id/like`                | Like or unlike           |
| POST / DELETE  | `/:id/reshare`             | Reshare or undo          |
| POST / DELETE  | `/:id/save`                | Save or unsave           |
| GET / POST     | `/:id/comments`            | Retrieve or add comments |
| PATCH / DELETE | `/:id/comments/:commentId` | Edit or delete comments  |

### Users – `/api/users`

| Method | Endpoint         | Description            |
| ------ | ---------------- | ---------------------- |
| GET    | `/search?q=ade`  | Search users           |
| PATCH  | `/me`            | Update profile         |
| PATCH  | `/me/avatar`     | Update profile picture |
| GET    | `/:id`           | View user profile      |
| GET    | `/:id/posts`     | View user's posts      |
| GET    | `/:id/followers` | View followers         |
| GET    | `/:id/following` | View following         |
| POST   | `/:id/follow`    | Follow user            |
| DELETE | `/:id/unfollow`  | Unfollow user          |

### Notifications – `/api/notifications`

| Method | Endpoint      | Description              |
| ------ | ------------- | ------------------------ |
| GET    | `/`           | Get notifications        |
| PATCH  | `/read-all`   | Mark all as read         |
| PATCH  | `/:id/read`   | Mark one as read         |
| DELETE | `/:id/delete` | Delete notification      |
| DELETE | `/delete-all` | Delete all notifications |

List endpoints support pagination using:

```text
?page=1&limit=20
```

The maximum page limit is 50.

## Media Upload Restrictions

- Supported image formats: JPEG, PNG, WebP.
- Supported video formats: MP4, MOV, WebM.
- Maximum 10 images per post.
- One video per post.
- Images: Maximum 5 MB each.
- Videos: Maximum 50 MB.
- Images and videos cannot be mixed in one post.

The backend validates uploaded file contents rather than relying only on file extensions.

## Security and Authentication

Orbit implements several security mechanisms:

- JWT access tokens with a 15-minute lifetime.
- Refresh tokens stored in HttpOnly cookies.
- Refresh token rotation.
- Hashed refresh tokens stored in MongoDB.
- Password hashing using bcryptjs.
- Email verification and password reset codes.
- Zod request validation.
- Rate limiting.
- Helmet security headers.
- Restricted CORS origins.

## Deployment

Orbit uses separate hosting services for its frontend and backend.

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** MongoDB Atlas
- **Media Storage:** Cloudinary

### Backend Deployment (Render)

1. Connect your GitHub repository to Render.
2. Create a new Web Service.
3. Select the Orbit repository.
4. Set the Root Directory to `Backend`.
5. Set the Build Command to:

```bash
npm install
```

6. Set the Start Command to:

```bash
npm start
```

7. Add all required backend environment variables.
8. Set `NODE_ENV` to `production`.
9. Deploy the service.

Your backend will receive a public URL.

### Frontend Deployment (Vercel)

1. Connect your GitHub repository to Vercel.
2. Import the Orbit repository.
3. Set the Root Directory to `Frontend`.
4. Select the Other framework preset.
5. No build command is required.
6. Deploy the project.

After deployment, configure the frontend to communicate with the live API.

Add this configuration above the `api.js` script in `Frontend/index.html`:

```html
<script>
  window.ORBIT_API_URL = "https://your-render-api.onrender.com";
</script>
<script src="js/api.js"></script>
```

Replace the example URL with your actual Render backend URL.

### Production CORS Configuration

Set the backend's `CLIENT_URL` environment variable to your deployed Vercel frontend URL.

For example:

```env
CLIENT_URL=https://your-orbit-app.vercel.app
NODE_ENV=production
```

Both frontend and backend must use HTTPS for cross-domain refresh cookies to work correctly.

## Backend Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Start development server             |
| `npm start`          | Start production server              |
| `npm run seed:admin` | Create initial administrator account |

## Future Improvements

Potential improvements include:

- Real-time messaging.
- Live notifications.
- More advanced content discovery.
- Additional moderation and administration tools.

## Author

**Developed by Shinayo20**

GitHub: [@Shinayo20](https://github.com/Shinayo20)

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
