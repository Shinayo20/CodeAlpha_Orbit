# Orbit Social — Vanilla Frontend

A responsive social-network frontend built with plain HTML, CSS and JavaScript. No React, build step, or frontend framework is used.

## Run locally

1. Start the Express API on port `3500`.
2. Serve this folder using VS Code Live Server on port `5500` (or another static server).
3. Open `http://localhost:5500`.

The API client uses `http://localhost:3500` on localhost and `https://codealpha-orbit.onrender.com` everywhere else. To override it, add this before `js/api.js` in `index.html`:

```html
<script>
  window.ORBIT_API_URL = "https://your-api-domain.example";
</script>
```

Your backend CORS allowlist currently includes `http://localhost:5500` and `http://127.0.0.1:5500`, and the refresh-token cookie is sent with `credentials: 'include'`.

## Implemented API connections

- `POST /api/auth/register`, `/verify`, `/login`, `/logout`, `/refresh`, `/forgot-password`, `/reset-password`
- `GET /api/auth/me`
- `GET /api/posts/latest`, `/following`, `/users/:id/posts` through the user route
- `POST /api/posts`, `POST/DELETE /api/posts/:id/like`, `POST/DELETE /api/posts/:id/reshare`
- `GET/POST /api/posts/:id/comments`
- `GET /api/users/search`, `GET /api/users/:id`, `PATCH /api/users/me`, `POST/DELETE /api/users/:id/follow|unfollow`
- `GET /api/notifications`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id/delete`

## Important backend notes

- Login uses `{ identifier, password }` (identifier can be username or email).
- Register uses `{ name, email, username, password }`; email verification uses `{ email, code }`.
- Post uploads use multipart field name `media`, and optional text field `postBody`.
- API access token is held only in JavaScript memory and is never written to localStorage or sessionStorage. On every full page reload, the app calls `/api/auth/refresh`; the backend reads the refresh token from its HttpOnly cookie, rotates it, and returns a new short-lived access token. The browser sends the cookie with `credentials: 'include'`.
- The API's CORS config currently allows port `5500`. If you use another port, add that exact origin to `config/corsOptions.js` and set `CLIENT_URL` accordingly.
- The notification controller exports an unread-count handler but the route file does not expose a count endpoint, so this frontend derives the unread badge from the first notifications page.
