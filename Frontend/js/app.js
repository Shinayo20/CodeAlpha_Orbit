const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const state = {
  user: null,
  page: "home",
  feed: "latest",
  feedPage: 1,
  hasMore: false,
  posts: [],
  profileId: null,
  commentPost: null,
  selectedFiles: [],
  notificationsPage: 1,
  editingPostId: null,
  editingPostBody: "",
};
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const initials = (user) =>
  (user?.name || user?.username || "O").trim().slice(0, 1).toUpperCase();

const avatar = (user, cls = "avatar") =>
  user?.photoUrl
    ? `<img class="${cls}" src="${esc(user.photoUrl)}" alt="${esc(user.name || "User")}" loading="lazy">`
    : `<span class="${cls} avatar-fallback">${esc(initials(user))}</span>`;

function setAvatar(id, user, cls) {
  const element = document.getElementById(id);

  if (!element) return;

  const html = avatar(user, cls);

  const updatedHtml = html.replace(/^<(img|span)\b/, `<$1 id="${id}"`);

  element.outerHTML = updatedHtml;
}

const timeAgo = (date) => {
  const sec = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  if (sec < 604800) return `${Math.floor(sec / 86400)}d`;
  return new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
};

function toast(message, type = "") {
  const el = $("#toast");
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.className = "toast"), 3500);
}

function showAuth(which = "login") {
  $("#authView").classList.remove("hidden");
  $("#appView").classList.add("hidden");
  const forms = ["login", "register", "verify", "forgot", "reset"];
  forms.forEach((k) =>
    $("#" + k + "Form").classList.toggle("hidden", k !== which),
  );
  const titles = {
    login: ["Good to see you.", "Sign in and pick up where you left off."],
    register: [
      "Find your people.",
      "Create an account and make yourself at home.",
    ],
    verify: [
      "One last little step.",
      "Enter the 6-digit code we sent to your email.",
    ],
    forgot: ["Let’s get you back.", "We’ll send a reset code to your email."],
    reset: [
      "A fresh start.",
      "Enter your reset code and choose a new password.",
    ],
  };
  $("#authTitle").textContent = titles[which][0];
  $("#authSubtitle").textContent = titles[which][1];
  $("#authSwitch").classList.toggle(
    "hidden",
    !["login", "register"].includes(which),
  );
  $("#authSwitch").innerHTML =
    which === "login"
      ? 'New around here? <button class="text-button" data-auth="register">Create an account</button>'
      : 'Already have an account? <button class="text-button" data-auth="login">Sign in</button>';
}

function showApp() {
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");

  const u = state.user;

  $("#sideName").textContent = u.name;
  $("#sideHandle").textContent = "@" + u.username;

  setAvatar("sideAvatar", u, "avatar");
  setAvatar("composerAvatar", u, "avatar");
  setAvatar("topAvatar", u, "top-avatar avatar");
}

async function boot() {
  // Keep both views hidden until the refresh cookie has been checked.
  try {
    await API.refresh();
    const data = await API.get("/api/auth/me");
    state.user = data.user;

    showApp();
    const route = readRoute();
    await navigate(route.page, route.id, { fromHistory: true });
    updateUnread();
  } catch (error) {
    API.setToken(null);
    state.user = null;
    showAuth("login");
  }
}

function readRoute() {
  const parts = location.hash.replace(/^#/, "").split("/");
  const allowed = ["home", "explore", "notifications", "profile"];
  const page = allowed.includes(parts[0]) ? parts[0] : "home";
  return { page, id: page === "profile" ? parts[1] || null : null };
}

async function login(form) {
  const d = Object.fromEntries(new FormData(form));
  const result = await API.post("/api/auth/login", d);
  API.setToken(result.token);
  state.user = result.user;
  showApp();
  await navigate("home");
  updateUnread();
}

async function register(form) {
  const d = Object.fromEntries(new FormData(form));
  await API.post("/api/auth/register", d);
  $("#verifyForm [name=email]").value = d.email;
  showAuth("verify");
  toast("Verification code sent. Check your email.", "success");
}

async function verify(form) {
  const result = await API.post(
    "/api/auth/verify",
    Object.fromEntries(new FormData(form)),
  );
  API.setToken(result.token);
  state.user = result.user;
  showApp();
  await navigate("home");
}

async function navigate(page, id, options = {}) {
  const allowed = ["home", "explore", "notifications", "profile"];
  if (!allowed.includes(page)) page = "home";

  state.page = page;
  state.profileId = page === "profile" ? id || state.user?._id : null;

  const routeHash = `#${page}${page === "profile" && state.profileId ? `/${state.profileId}` : ""}`;
  if (!options.fromHistory && location.hash !== routeHash) {
    history.pushState({ page, id: state.profileId }, "", routeHash);
  }

  $$(".nav-link,[data-page].mobile-nav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === page),
  );
  $$(".page").forEach((p) => p.classList.add("hidden"));
  $("#" + page + "Page").classList.remove("hidden");

  const meta = {
    home: ["YOUR DAILY SPACE", "Home"],
    explore: ["DISCOVER YOUR PEOPLE", "Explore"],
    notifications: ["STAY IN THE LOOP", "Notifications"],
    profile: ["YOUR CORNER OF ORBIT", "Profile"],
  };
  $("#pageEyebrow").textContent = meta[page][0];
  $("#pageTitle").textContent = meta[page][1];

  if (page === "home") await loadFeed(true);
  if (page === "explore") $("#peopleSearch").focus();
  if (page === "notifications") await loadNotifications();
  if (page === "profile") await loadProfile(state.profileId);
  window.scrollTo({ top: 0, behavior: "auto" });
}

window.addEventListener("popstate", async () => {
  if (!state.user) return;
  const route = readRoute();
  await navigate(route.page, route.id, { fromHistory: true });
});

async function loadFeed(reset = false) {
  if (reset) {
    state.feedPage = 1;
    state.posts = [];
    $("#feedList").innerHTML =
      '<div class="loading-card">Finding your orbit<span class="loader"></span></div>';
  }
  const path =
    state.feed === "following" ? "/api/posts/following" : "/api/posts/latest";
  try {
    const d = await API.get(`${path}?page=${state.feedPage}&limit=10`);
    state.posts = reset ? d.posts : [...state.posts, ...d.posts];
    state.hasMore = !!d.hasMore;
    renderFeed();
    $("#loadMore").classList.toggle("hidden", !state.hasMore);
  } catch (e) {
    $("#feedList").innerHTML =
      `<div class="empty-state">${esc(e.message)}<br><button class="secondary-btn" onclick="loadFeed(true)">Try again</button></div>`;
  }
}

function postCard(p) {
  const u = p.author || {};
  const media = (p.media || [])
    .map((m) =>
      m.mediaType === "video"
        ? `<video controls preload="metadata" src="${esc(m.url)}"></video>`
        : `<img src="${esc(m.url)}" alt="Post media" loading="lazy">`,
    )
    .join("");
  return `<article class="post-card card" data-post="${esc(p._id)}"><div class="post-head"><button type="button" class="avatar-profile-link" data-user="${esc(u._id)}" aria-label="Open ${esc(u.name || "user")} profile">${avatar(u)}</button><div class="post-author"><b class="profile-link" data-user="${esc(u._id)}">${esc(u.name || "Orbit member")}</b><span>@${esc(u.username || "member")} · ${timeAgo(p.createdAt)}${p.isEdited ? " · edited" : ""}</span></div>${p.isMine ? `<div class="post-menu-wrap"><button type="button" class="post-menu" data-menu="${esc(p._id)}" aria-label="Post options" aria-expanded="false">···</button><div class="post-menu-dropdown hidden" data-menu-panel="${esc(p._id)}"><button type="button" data-edit-post="${esc(p._id)}">Edit post</button><button type="button" class="danger" data-delete="${esc(p._id)}">Move to trash</button></div></div>` : ""}</div>${p.postBody ? `<p class="post-text">${esc(p.postBody).replace(/\n/g, "<br>")}</p>` : ""}${media ? `<div class="post-media ${p.media?.length > 1 ? "multi" : ""}">${media}</div>` : ""}<div class="post-stats"><span>${Number(p.likesCount) || 0} likes</span><span>${Number(p.commentsCount) || 0} comments</span><span>${Number(p.resharesCount) || 0} reshares</span></div><div class="post-actions"><button class="${p.isLiked ? "liked" : ""}" data-like="${esc(p._id)}">${p.isLiked ? "♥" : "♡"} <span>Like</span></button><button data-comments="${esc(p._id)}">▢ <span>Comment</span></button><button class="${p.isReshared ? "reshared" : ""}" data-reshare="${esc(p._id)}">↗ <span>Reshare</span></button><button class="${p.isSaved ? "saved" : ""}" data-save="${esc(p._id)}">${p.isSaved ? "★" : "☆"} <span>${p.isSaved ? "Saved" : "Save"}</span></button></div></article>`;
}

function renderFeed() {
  $("#feedList").innerHTML = state.posts.length
    ? state.posts.map(postCard).join("")
    : '<div class="empty-state"><span>✳</span><h3>Your feed is waiting.</h3><p>Be the first to share a thought, or explore people to follow.</p><button class="primary-btn" data-open-composer>Write a post →</button></div>';
}

async function publishPost(form, files) {
  const fd = new FormData();
  const text = form.elements.postBody.value.trim();
  if (text) fd.append("postBody", text);
  files.forEach((f) => fd.append("media", f));
  if (!text && !files.length)
    throw new Error("Write something or add media first.");
  await API.upload("/api/posts", fd);
  form.reset();
  state.selectedFiles = [];
  $("#modalPreview").innerHTML = "";
  $("#quickPreview").innerHTML = "";
  $("#composerModal").classList.add("hidden");
  toast("Your post is out in the world.", "success");
  if (state.page === "home") {
    state.feed = "latest";
    $$("[data-feed]").forEach((b) =>
      b.classList.toggle("active", b.dataset.feed === "latest"),
    );
    await loadFeed(true);
  }
}

async function toggleLike(id, btn) {
  const p = state.posts.find((x) => x._id === id);
  if (!p) return;
  const liked = !p.isLiked;
  btn.disabled = true;
  try {
    const d = await API.request(`/api/posts/${id}/like`, {
      method: liked ? "POST" : "DELETE",
    });
    p.isLiked = liked;
    p.likesCount = d.likesCount;
    renderFeed();
  } catch (e) {
    toast(e.message, "error");
  }
}

async function toggleReshare(id) {
  const p = state.posts.find((x) => x._id === id);
  if (!p) return;
  try {
    await API.request(`/api/posts/${id}/reshare`, {
      method: p.isReshared ? "DELETE" : "POST",
    });
    p.isReshared = !p.isReshared;
    p.resharesCount = Math.max(
      0,
      (p.resharesCount || 0) + (p.isReshared ? 1 : -1),
    );
    renderFeed();
    toast(p.isReshared ? "Post reshared." : "Reshare removed.", "success");
  } catch (e) {
    toast(e.message, "error");
  }
}

async function openComments(id) {
  state.commentPost = id;
  $("#commentsModal").classList.remove("hidden");
  $("#commentsList").innerHTML =
    '<div class="loading-card">Loading conversation...</div>';
  try {
    const d = await API.get(`/api/posts/${id}/comments`);
    $("#commentsList").innerHTML = d.comments.length
      ? d.comments
          .map(
            (c) =>
              `<div class="comment-item">${avatar(c.user, "avatar small-avatar")}<div><b>${esc(c.user?.name || "Member")}</b><small>@${esc(c.user?.username || "")}</small><p>${esc(c.text)}</p></div></div>`,
          )
          .join("")
      : '<div class="empty-state">No comments yet. Start the conversation.</div>';
  } catch (e) {
    $("#commentsList").textContent = e.message;
  }
}

async function openEditPost(id) {
  const post =
    state.posts.find((x) => x._id === id) ||
    (state.page === "profile" ? null : null);
  let body = post?.postBody || "";
  if (!post) {
    try {
      const d = await API.get(`/api/posts/${id}`);
      body = d.post?.postBody || "";
      state.editingPostId = id;
      state.editingPostBody = body;
    } catch (e) {
      toast(e.message, "error");
      return;
    }
  } else {
    state.editingPostId = id;
    state.editingPostBody = body;
  }
  const form = $("#editPostForm");
  if (!form) return;
  form.elements.postBody.value = body;
  $("#editCharCount").textContent = `${body.length} / 2000`;
  openModal("editPostModal");
}

async function saveEditPost(form) {
  const id = state.editingPostId;
  if (!id) return;
  const postBody = form.elements.postBody.value.trim();
  await API.patch(`/api/posts/${id}`, { postBody });
  const local = state.posts.find((p) => p._id === id);
  if (local) {
    local.postBody = postBody;
    local.isEdited = true;
    renderFeed();
  }
  closeModal("editPostModal");
  state.editingPostId = null;
  toast("Post updated.", "success");
  if (state.page === "profile" && state.profileId) {
    await loadProfile(state.profileId);
  }
}

async function loadTrash() {
  const list = $("#profilePostList");
  if (!list) return;
  list.innerHTML = '<div class="loading-card">Loading trash...</div>';
  try {
    const d = await API.get("/api/posts/trash");
    if (!d.posts?.length) {
      list.innerHTML =
        '<div class="empty-state"><span>🗑</span><h3>Trash is empty</h3><p>Deleted posts will appear here for a while before they are permanently removed.</p></div>';
      return;
    }
    list.innerHTML = d.posts
      .map(
        (p) =>
          `<article class="post-card card trashed" data-post="${esc(p._id)}"><div class="post-head"><div class="post-author"><b>Your post</b><span>Deleted ${timeAgo(p.deletedAt)}</span></div></div>${p.postBody ? `<p class="post-text">${esc(p.postBody).replace(/\n/g, "<br>")}</p>` : ""}${(p.media || []).length ? `<div class="post-media">${(p.media || []).map((m) => (m.mediaType === "video" ? `<video controls preload="metadata" src="${esc(m.url)}"></video>` : `<img src="${esc(m.url)}" alt="Post media" loading="lazy">`)).join("")}</div>` : ""}<div class="post-actions"><button class="secondary-btn" data-restore="${esc(p._id)}">Restore</button><button class="secondary-btn danger-outline" data-permanent="${esc(p._id)}">Delete forever</button></div></article>`,
      )
      .join("");
  } catch (e) {
    list.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
  }
}

async function loadSaved() {
  const list = $("#profilePostList");
  if (!list) return;
  list.innerHTML = '<div class="loading-card">Loading saved posts...</div>';
  try {
    const d = await API.get("/api/posts/saved?page=1&limit=30");
    if (!d.posts?.length) {
      list.innerHTML =
        '<div class="empty-state"><span>★</span><h3>No saved posts</h3><p>Tap the star on a post to save it for later.</p></div>';
      return;
    }
    list.innerHTML = d.posts.map(postCard).join("");
  } catch (e) {
    list.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
  }
}

async function deleteAllMyPosts() {
  if (
    !confirm(
      "Move ALL of your posts to trash? You can restore them later from Trash.",
    )
  )
    return;
  try {
    const d = await API.del("/api/posts");
    toast(d.message || "All posts moved to trash.", "success");
    if (state.page === "profile") await loadProfile(state.user._id);
    else if (state.page === "home") await loadFeed(true);
  } catch (e) {
    toast(e.message, "error");
  }
}

async function loadProfile(id) {
  const box = $("#profileContent");
  box.innerHTML = '<div class="loading-card">Opening profile...</div>';
  try {
    const [profile, posts] = await Promise.all([
      API.get(`/api/users/${id}`),
      API.get(`/api/users/${id}/posts?page=1&limit=20`),
    ]);
    const u = profile.user;
    const ownActions = u.isMe
      ? `<div class="profile-actions"><button class="secondary-btn" id="editProfile">Edit profile</button><button class="secondary-btn danger-outline" id="deleteAllPosts" type="button">Delete all posts</button></div>`
      : `<button class="primary-btn" id="profileFollow" data-follow="${esc(u._id)}" data-following="${u.isFollowing}">${u.isFollowing ? "Following" : "Follow"}</button>`;
    const tabs = u.isMe
      ? `<div class="feed-tabs profile-tabs"><button type="button" class="feed-tab active" data-profile-tab="posts">Posts</button><button type="button" class="feed-tab" data-profile-tab="saved">Saved</button><button type="button" class="feed-tab" data-profile-tab="trash">Trash</button></div>`
      : `<div class="feed-tabs"><span class="feed-tab active">Posts</span></div>`;
    box.innerHTML = `<div class="profile-cover"></div><div class="profile-header card">${avatar(u, "profile-avatar")}<div class="profile-main"><div class="profile-title"><div><h2>${esc(u.name)}</h2><span>@${esc(u.username)}</span></div>${ownActions}</div><p class="profile-bio">${esc(u.bio || "A new voice in the orbit.")}</p><div class="profile-stats"><span><b>${u.postsCount}</b> posts</span><span><b>${u.followersCount}</b> followers</span><span><b>${u.followingCount}</b> following</span></div></div></div><div class="profile-posts">${tabs}<div class="post-list" id="profilePostList">${posts.posts.length ? posts.posts.map(postCard).join("") : '<div class="empty-state">Nothing here just yet.</div>'}</div></div>`;
  } catch (e) {
    box.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
  }
}

async function followUser(id, following) {
  try {
    await API.request(`/api/users/${id}/${following ? "unfollow" : "follow"}`, {
      method: following ? "DELETE" : "POST",
    });
    toast(
      following
        ? "You unfollowed this account."
        : "You are now following this account.",
      "success",
    );
    await loadProfile(id);
  } catch (e) {
    toast(e.message, "error");
  }
}

async function searchUsers(q) {
  const box = $("#searchResults");
  if (q.trim().length < 2) {
    box.innerHTML =
      '<div class="empty-state">Type at least 2 characters to search.</div>';
    return;
  }
  box.innerHTML = '<div class="loading-card">Finding people...</div>';
  try {
    const d = await API.get(
      `/api/users/search?q=${encodeURIComponent(q.trim())}`,
    );
    box.innerHTML = d.users.length
      ? d.users
          .map(
            (u) =>
              `<div class="person-card card">${avatar(u, "person-avatar")}<div class="person-info"><b>${esc(u.name)}</b><span>@${esc(u.username)}</span></div><button class="secondary-btn" data-open-user="${esc(u._id)}">View profile</button></div>`,
          )
          .join("")
      : '<div class="empty-state">No people found. Try another search.</div>';
  } catch (e) {
    box.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
  }
}

async function loadNotifications() {
  const box = $("#notificationList");
  box.innerHTML =
    '<div class="loading-card">Checking your notifications...</div>';
  try {
    const d = await API.get("/api/notifications?page=1&limit=30");
    box.innerHTML = d.notifications.length
      ? d.notifications
          .map(
            (n) =>
              `<div class="notification-item card ${n.isRead ? "" : "unread"}" data-notification="${esc(n._id)}">${avatar(n.sender, "avatar")}<div class="notification-copy"><p><b>${esc(n.sender?.name || "Someone")}</b> ${{ like: "liked your post", comment: "commented on your post", follow: "started following you", reshare: "reshared your post", reply: "replied to your comment" }[n.type] || "interacted with you"}.</p><small>${timeAgo(n.createdAt)}</small></div><button class="notification-delete" data-delete-notification="${esc(n._id)}">×</button></div>`,
          )
          .join("")
      : '<div class="empty-state"><span>♧</span><h3>All caught up.</h3><p>When people interact with you, you’ll find it here.</p></div>';
  } catch (e) {
    box.innerHTML = `<div class="empty-state">${esc(e.message)}</div>`;
  }
}

async function updateUnread() {
  try {
    const d = await API.get("/api/notifications?page=1&limit=50");
    const count = d.notifications.filter((n) => !n.isRead).length;
    $("#notificationBadge").textContent = count > 9 ? "9+" : count;
    $("#notificationBadge").classList.toggle("hidden", !count);
  } catch {}
}

async function loadSuggestions() {
  try {
    const d = await API.get(`/api/users/search?q=${encodeURIComponent("or")}`);
    const people = d.users.filter((u) => u._id !== state.user._id).slice(0, 4);
    $("#suggestedPeople").innerHTML = people.length
      ? people
          .map(
            (u) =>
              `<div class="suggested-person">${avatar(u, "avatar small-avatar")}<div><b>${esc(u.name)}</b><small>@${esc(u.username)}</small></div><button data-open-user="${esc(u._id)}">View</button></div>`,
          )
          .join("")
      : '<p class="muted">Try Explore to find people.</p>';
  } catch {}
}

function openModal(id) {
  $("#" + id).classList.remove("hidden");
}

function closeModal(id) {
  $("#" + id).classList.add("hidden");
}

function previewFiles(files, target) {
  target.innerHTML = [...files]
    .map((f) =>
      f.type.startsWith("video/")
        ? `<span class="preview-chip">▣ ${esc(f.name)}</span>`
        : `<span class="preview-chip">▧ ${esc(f.name)}</span>`,
    )
    .join("");
}

document.addEventListener("click", async (e) => {
  const auth = e.target.closest("[data-auth]");
  if (auth) {
    showAuth(auth.dataset.auth);
    return;
  }
  const close = e.target.closest("[data-close]");
  if (close) {
    closeModal(close.dataset.close);
    return;
  }
  const nav = e.target.closest("[data-page]");
  if (nav) {
    navigate(nav.dataset.page);
    return;
  }
  const feed = e.target.closest("[data-feed]");
  if (feed) {
    state.feed = feed.dataset.feed;
    $$("[data-feed]").forEach((b) => b.classList.toggle("active", b === feed));
    loadFeed(true);
    return;
  }
  if (
    e.target.closest("#openComposer") ||
    e.target.closest("[data-open-composer]")
  ) {
    openModal("composerModal");
    return;
  }
  const like = e.target.closest("[data-like]");
  if (like) {
    toggleLike(like.dataset.like, like);
    return;
  }
  const resh = e.target.closest("[data-reshare]");
  if (resh) {
    toggleReshare(resh.dataset.reshare);
    return;
  }
  const comments = e.target.closest("[data-comments]");
  if (comments) {
    openComments(comments.dataset.comments);
    return;
  }
  const user = e.target.closest("[data-user],[data-open-user]");
  if (user) {
    navigate("profile", user.dataset.user || user.dataset.openUser);
    return;
  }
  const follow = e.target.closest("[data-follow]");
  if (follow) {
    followUser(follow.dataset.follow, follow.dataset.following === "true");
    return;
  }
  // close open post menus when clicking elsewhere
  if (!e.target.closest(".post-menu-wrap")) {
    $$(".post-menu-dropdown").forEach((el) => el.classList.add("hidden"));
    $$(".post-menu").forEach((el) => el.setAttribute("aria-expanded", "false"));
  }

  const menuBtn = e.target.closest("[data-menu]");
  if (menuBtn) {
    e.stopPropagation();
    const id = menuBtn.dataset.menu;
    const panel = document.querySelector(`[data-menu-panel="${id}"]`);
    const open = panel && !panel.classList.contains("hidden");
    $$(".post-menu-dropdown").forEach((el) => el.classList.add("hidden"));
    $$(".post-menu").forEach((el) => el.setAttribute("aria-expanded", "false"));
    if (panel && !open) {
      panel.classList.remove("hidden");
      menuBtn.setAttribute("aria-expanded", "true");
    }
    return;
  }

  const editPost = e.target.closest("[data-edit-post]");
  if (editPost) {
    $$(".post-menu-dropdown").forEach((el) => el.classList.add("hidden"));
    openEditPost(editPost.dataset.editPost);
    return;
  }

  const delPost = e.target.closest("[data-delete]");
  if (delPost && confirm("Move this post to trash?")) {
    try {
      await API.del(`/api/posts/${delPost.dataset.delete}`);
      state.posts = state.posts.filter((p) => p._id !== delPost.dataset.delete);
      renderFeed();
      if (state.page === "profile") {
        const list = $("#profilePostList");
        const card = document.querySelector(
          `[data-post="${delPost.dataset.delete}"]`,
        );
        if (card) card.remove();
        if (list && !list.querySelector(".post-card")) {
          list.innerHTML =
            '<div class="empty-state">Nothing here just yet.</div>';
        }
      }
      toast("Post moved to trash.", "success");
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }

  const restore = e.target.closest("[data-restore]");
  if (restore) {
    try {
      await API.patch(`/api/posts/${restore.dataset.restore}/restore`, {});
      toast("Post restored.", "success");
      await loadTrash();
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }

  const profileTab = e.target.closest("[data-profile-tab]");
  if (profileTab) {
    $$("[data-profile-tab]").forEach((t) =>
      t.classList.toggle("active", t === profileTab),
    );
    const tab = profileTab.dataset.profileTab;
    if (tab === "trash") await loadTrash();
    else if (tab === "saved") await loadSaved();
    else if (state.profileId) await loadProfile(state.profileId);
    return;
  }

  const saveBtn = e.target.closest("[data-save]");
  if (saveBtn) {
    const id = saveBtn.dataset.save;
    const post = state.posts.find((x) => x._id === id);
    const currentlySaved = post?.isSaved || saveBtn.classList.contains("saved");
    try {
      await API.request(`/api/posts/${id}/save`, {
        method: currentlySaved ? "DELETE" : "POST",
      });
      if (post) post.isSaved = !currentlySaved;
      // update any matching buttons in DOM
      $$("[data-save]").forEach((btn) => {
        if (btn.dataset.save === id) {
          const now = !currentlySaved;
          btn.classList.toggle("saved", now);
          btn.innerHTML = `${now ? "★" : "☆"} <span>${now ? "Saved" : "Save"}</span>`;
        }
      });
      toast(currentlySaved ? "Removed from saved." : "Post saved.", "success");
      // if on saved tab and unsaved, remove card
      if (currentlySaved && state.page === "profile") {
        const active = document.querySelector(
          '[data-profile-tab="saved"].active',
        );
        if (active) await loadSaved();
      }
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }

  const permanent = e.target.closest("[data-permanent]");
  if (
    permanent &&
    confirm("Delete this post forever? This cannot be undone.")
  ) {
    try {
      await API.del(`/api/posts/${permanent.dataset.permanent}/permanent`);
      toast("Post permanently deleted.", "success");
      await loadTrash();
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }

  if (e.target.id === "deleteAllPosts") {
    await deleteAllMyPosts();
    return;
  }
  const delN = e.target.closest("[data-delete-notification]");
  if (delN) {
    try {
      await API.del(
        `/api/notifications/${delN.dataset.deleteNotification}/delete`,
      );
      delN.closest(".notification-item").remove();
      updateUnread();
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }
});

$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = e.submitter;
  b.disabled = true;
  try {
    await login(e.target);
  } catch (err) {
    toast(err.message, "error");
  } finally {
    b.disabled = false;
  }
});

$("#registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await register(e.target);
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#verifyForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await verify(e.target);
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#resendCode").addEventListener("click", async () => {
  try {
    await API.post("/api/auth/resend", {
      email: $("#verifyForm [name=email]").value,
    });
    toast(
      "If the account is awaiting verification, a new code has been sent.",
      "success",
    );
  } catch (e) {
    toast(e.message, "error");
  }
});

$("#forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await API.post(
      "/api/auth/forgot-password",
      Object.fromEntries(new FormData(e.target)),
    );
    showAuth("reset");
    $("#resetForm [name=email]").value = e.target.email.value;
    toast("If the account exists, a reset code has been sent.", "success");
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#resetForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await API.post(
      "/api/auth/reset-password",
      Object.fromEntries(new FormData(e.target)),
    );
    showAuth("login");
    toast("Password updated. Please sign in.", "success");
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#postForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = e.submitter;
  b.disabled = true;
  try {
    await publishPost(e.target, state.selectedFiles);
  } catch (err) {
    toast(err.message, "error");
  } finally {
    b.disabled = false;
  }
});

$("#openComposer").addEventListener("click", () => openModal("composerModal"));

$("#postMedia").addEventListener("change", (e) => {
  state.selectedFiles = [...e.target.files];
  previewFiles(state.selectedFiles, $("#modalPreview"));
});

$("#quickMedia").addEventListener("change", (e) => {
  state.selectedFiles = [...e.target.files];
  previewFiles(state.selectedFiles, $("#quickPreview"));
  openModal("composerModal");
});

$("#quickPost").addEventListener("click", () => openModal("composerModal"));

$("#postForm [name=postBody]").addEventListener(
  "input",
  (e) => ($("#charCount").textContent = `${e.target.value.length} / 2000`),
);

$("#loadMore").addEventListener("click", () => {
  state.feedPage++;
  loadFeed(false);
});

let searchTimer;
$("#peopleSearch").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => searchUsers(e.target.value), 250);
});

$("#globalSearch").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    navigate("explore");
    $("#peopleSearch").value = e.target.value;
    searchUsers(e.target.value);
  }
});

$("#markAllRead").addEventListener("click", async () => {
  try {
    await API.patch("/api/notifications/read-all", {});
    $$(".notification-item").forEach((n) => n.classList.remove("unread"));
    updateUnread();
    toast("All notifications marked as read.", "success");
  } catch (e) {
    toast(e.message, "error");
  }
});

document.addEventListener("click", (e) => {
  if (e.target.id === "editProfile") {
    const f = $("#editProfileForm");
    f.name.value = state.user.name;
    f.username.value = state.user.username;
    f.bio.value = state.user.bio || "";
    openModal("profileModal");
  }
});

$("#uploadProfilePhoto").addEventListener("click", async () => {
  const input = $("#profilePhotoInput");
  const file = input.files && input.files[0];

  if (!file) {
    toast("Choose a profile picture first.", "error");
    return;
  }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    toast("Choose a JPG, PNG or WebP image.", "error");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toast("Your profile picture must be 5 MB or smaller.", "error");
    return;
  }

  const form = new FormData();
  form.append("media", file);
  const button = $("#uploadProfilePhoto");
  button.disabled = true;

  try {
    const result = await API.upload("/api/users/me/avatar", form, "PATCH");
    state.user = { ...state.user, ...result.user };
    showApp();
    await loadProfile(state.user._id);
    input.value = "";
    toast("Profile picture updated.", "success");
  } catch (error) {
    toast(error.message, "error");
  } finally {
    button.disabled = false;
  }
});

$("#changePasswordForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.submitter;
  if (btn) btn.disabled = true;
  try {
    const body = Object.fromEntries(new FormData(e.target));
    const data = await API.patch("/api/auth/change-password", body);
    if (data.token) API.setToken(data.token);
    if (data.user) state.user = { ...state.user, ...data.user };
    e.target.reset();
    toast("Password updated. Other sessions were signed out.", "success");
  } catch (err) {
    toast(err.message, "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

$("#editProfileForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const d = await API.patch(
      "/api/users/me",
      Object.fromEntries(new FormData(e.target)),
    );
    state.user = { ...state.user, ...d.user };
    showApp();
    closeModal("profileModal");
    await loadProfile(state.user._id);
    toast("Profile updated.", "success");
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#editPostForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = e.submitter;
  if (btn) btn.disabled = true;
  try {
    await saveEditPost(e.target);
  } catch (err) {
    toast(err.message, "error");
  } finally {
    if (btn) btn.disabled = false;
  }
});

$("#editPostForm textarea")?.addEventListener("input", (e) => {
  const el = $("#editCharCount");
  if (el) el.textContent = `${e.target.value.length} / 2000`;
});

$("#commentForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await API.post(
      `/api/posts/${state.commentPost}/comments`,
      Object.fromEntries(new FormData(e.target)),
    );
    e.target.reset();
    await openComments(state.commentPost);
    const p = state.posts.find((x) => x._id === state.commentPost);
    if (p) {
      p.commentsCount = (p.commentsCount || 0) + 1;
      renderFeed();
    }
  } catch (err) {
    toast(err.message, "error");
  }
});

$("#logoutBtn").addEventListener("click", async () => {
  try {
    await API.post("/api/auth/logout", {});
  } catch {}
  API.setToken(null);
  state.user = null;
  showAuth("login");
});

$("#sidebarMe").addEventListener("click", () => navigate("profile"));

$("#topAvatar").addEventListener("click", () => navigate("profile"));

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-open-own-profile]")) navigate("profile");
});
(async () => {
  await boot();
  if (state.user) loadSuggestions();
})();
