# Orbit (frontend)

The website for **Orbit**, a social network where you share text, photos and short videos, follow people and see what they are up to.

It is written in plain HTML, CSS and JavaScript. There is no React, no build step and nothing to install. You can open it with any static server.

It talks to the Orbit API in the `Backend` folder, so start that first.

## What you can do

- Create an account, confirm it with the 6-digit code sent to your email, and log in with your email or username
- Reset a forgotten password
- Post text, up to 10 photos, or one video, with a preview before you publish
- Read your feed: **For you** (newest posts first) or **Following**, with a Load more button
- Like, comment and reshare, and save posts for later
- Edit the text of your own posts
- Delete a post and find it in your trash for 30 days. Restore it or delete it forever
- Follow and unfollow people, and view their profiles
- Search for people on the Explore page
- Edit your profile, change your picture and change your password
- Get notifications, mark them as read or delete them
- Use it on a phone: the layout switches to a bottom navigation bar on small screens

## Run it locally

You need the backend running first (see `Backend/README.md`), by default on port 3500.

1. Open the `Frontend` folder in VS Code.
2. Right-click `index.html` and choose **Open with Live Server**.
3. Make sure the address in your browser is **`http://localhost:5500`**.

> **Use `localhost`, not `127.0.0.1`.** Live Server sometimes opens `127.0.0.1`. The site will load, but the login cookie won't be stored, so you will be logged out every time you refresh. If that happens, change the address bar to `localhost`.

You can also serve the folder with any static server, for example `npx serve`. If you use a port other than 5500, add that address to the allowed origins in the backend (`config/corsOptions.js`).

## Pointing it at your API

By default the app calls `http://localhost:3500`. To use a different API, for example after you deploy, add this above the `api.js` script in `index.html`:

```html
<script>
  window.ORBIT_API_URL = "https://your-api.example.com";
</script>
<script src="js/api.js"></script>
```

On the backend, set `CLIENT_URL` to the address where this frontend is hosted so CORS allows it.

## How it works

- **Where things are:** `index.html` holds every screen (login, home, explore, notifications, profile) and the pop-ups. `js/api.js` talks to the server. `js/app.js` runs the app. `css/styles.css` handles the design.
- **Login:** the access token lives only in JavaScript memory. It is never saved in localStorage, which keeps it away from other scripts.
- **Staying logged in:** the refresh token sits in an HttpOnly cookie. When you reload the page, the app asks the server for a fresh access token. If the cookie is valid you stay logged in, otherwise you see the login screen.
- **Expired tokens:** if the server says your access token ran out, the app refreshes it and repeats the request without you noticing.
- **Feeds:** posts load 10 at a time, and the server tells the app whether there are more.

## Project structure

```
Frontend/
├── index.html        All screens and pop-ups
├── css/styles.css    Styling and responsive layout
├── js/api.js         API client with automatic token refresh
├── js/app.js         App logic: auth, feed, posts, profile, notifications
├── images/           Logo
├── favicon.svg
└── logo.svg
```

## Hosting it

Because it is just static files, you can host the `Frontend` folder for free on Netlify, Vercel or GitHub Pages. After you deploy:

1. Set `window.ORBIT_API_URL` to your live API address.
2. Set `CLIENT_URL` on the backend to your live frontend address.
3. Make sure both use HTTPS, otherwise the login cookie will not work between two different domains.

## Troubleshooting

| Problem                           | Likely cause                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Logged out every time you refresh | You opened the site on `127.0.0.1` instead of `localhost`, or the backend `CLIENT_URL` doesn't match your address                   |
| "Cannot reach the server"         | The backend isn't running, or `ORBIT_API_URL` is wrong                                                                              |
| A CORS error in the console       | Your frontend's address isn't allowed in the backend CORS settings                                                                  |
| No verification email             | Check spam, and check `EMAIL_USER` and `EMAIL_PASS` (a Gmail app password) in the backend `.env`                                    |
| Upload rejected                   | Only JPEG, PNG, WebP, MP4, MOV and WebM files are accepted. Images up to 5 MB, video up to 50 MB, and no mixing images with a video |
