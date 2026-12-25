/* Orbit API client — vanilla JavaScript, no dependencies. */
const API = (() => {
  // Local development talks to your local API, everything else to Render.
  const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
  const BASE = (
    window.ORBIT_API_URL ||
    (isLocal ? "http://localhost:3500" : "https://codealpha-orbit.onrender.com")
  ).replace(/\/$/, "");

  let token = null;
  let refreshing = null;
  const setToken = (value) => {
    token = value || null;
  };

  const PUBLIC_AUTH_PATHS = new Set([
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/verify",
    "/api/auth/resend",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/refresh",
  ]);

  async function request(path, options = {}, retry = true) {
    const headers = new Headers(options.headers || {});
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const isForm = options.body instanceof FormData;
    if (options.body && !isForm && typeof options.body !== "string") {
      headers.set("Content-Type", "application/json");
      options.body = JSON.stringify(options.body);
    }
    let response;
    try {
      response = await fetch(`${BASE}${path}`, {
        ...options,
        headers,
        credentials: "include",
      });
    } catch {
      throw new Error(
        "Cannot reach the server. Check your internet connection and try again.",
      );
    }
    if (response.status === 401 && retry && !PUBLIC_AUTH_PATHS.has(path)) {
      try {
        await refresh();
        return request(path, options, false);
      } catch (error) {
        // Only a rejected refresh cookie means the session is over.
        if (error.status === 401) {
          setToken(null);
          window.dispatchEvent(new Event("orbit:session-expired"));
        }
      }
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(
        data.message || data.error || `Request failed (${response.status})`,
      );

      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function refresh() {
    if (!refreshing) {
      refreshing = (async () => {
        let response;

        try {
          response = await fetch(`${BASE}/api/auth/refresh`, {
            method: "POST",
            credentials: "include",
          });
        } catch {
          throw new Error(
            "Unable to reach the server while restoring your session.",
          );
        }

        const data = await response.json().catch(() => ({}));

        if (!response.ok || !data.token) {
          const error = new Error(
            data.message || "Unable to refresh your session.",
          );

          error.status = response.status;
          throw error;
        }

        setToken(data.token);

        return data;
      })().finally(() => {
        refreshing = null;
      });
    }

    return refreshing;
  }
  const get = (path) => request(path);
  const post = (path, body) => request(path, { method: "POST", body });
  const patch = (path, body) => request(path, { method: "PATCH", body });
  const del = (path) => request(path, { method: "DELETE" });
  const upload = (path, form, method = "POST") =>
    request(path, { method, body: form });
  return { BASE, get, post, patch, del, upload, setToken, refresh, request };
})();
