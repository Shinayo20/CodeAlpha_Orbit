/* Orbit frontend. One click listener, one post store, one router. */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const PAGES = {
  home: ["YOUR DAILY SPACE", "Home"],
  explore: ["DISCOVER YOUR PEOPLE", "Explore"],
  notifications: ["STAY IN THE LOOP", "Notifications"],
  profile: ["YOUR CORNER OF ORBIT", "Profile"],
  settings: ["YOUR ACCOUNT", "Settings"],
};

const state = {
  user: null,
  page: "home",
  profileId: null,
  feed: "latest",
  feedPage: 1,
  tab: "posts",
  tabPage: 1,
  notePage: 1,
  files: [],
  editingId: null,
  commentPost: null,
  people: { id: null, kind: null, page: 1 },
};

// Every post on screen (feed, profile, saved, modal) lives here,
// so like/save/edit/delete behave the same everywhere.
const posts = new Map();

/* ---------- Helpers ---------- */
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

function avatar(user, cls = "avatar") {
  if (user?.photoUrl) {
    return `<img class="${cls}" src="${esc(user.photoUrl)}" alt="${esc(user.name || "User")}" loading="lazy">`;
  }
  const letter = (user?.name || user?.username || "O").trim()[0].toUpperCase();
  return `<span class="${cls} avatar-fallback">${esc(letter)}</span>`;
}

function timeAgo(date) {
  const sec = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  if (sec < 604800) return `${Math.floor(sec / 86400)}d`;
  return new Date(date).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

const empty = (title, text = "") =>
  `<div class="empty-state"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
const loading = (text) =>
  `<div class="loading-card">${esc(text)}<span class="loader"></span></div>`;

function toast(message, type = "") {
  const el = $("#toast");
  el.textContent = message;
  el.className = `toast show ${type}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (el.className = "toast"), 3500);
}

const openModal = (id) => $("#" + id).classList.remove("hidden");
const closeModal = (id) => $("#" + id).classList.add("hidden");
const closeMenus = () =>
  $$(".post-menu-dropdown").forEach((m) => m.classList.add("hidden"));

/* ---------- Auth screens ---------- */
function showAuth(which = "login") {
  $("#splash").classList.add("hidden");
  $("#appView").classList.add("hidden");
  $("#authView").classList.remove("hidden");

  ["login", "register", "verify", "forgot", "reset"].forEach((k) =>
    $(`#${k}Form`).classList.toggle("hidden", k !== which),
  );

  const titles = {
    login: ["Good to see you.", "Sign in and pick up where you left off."],
    register: ["Find your people.", "Create an account to get started."],
    verify: ["One last step.", "Enter the 6-digit code we emailed you."],
    forgot: ["Let’s get you back.", "We’ll send a reset code to your email."],
    reset: ["A fresh start.", "Enter your code and choose a new password."],
  };
  $("#authTitle").textContent = titles[which][0];
  $("#authSubtitle").textContent = titles[which][1];

  $("#authSwitch").classList.toggle(
    "hidden",
    which === "verify" || which === "reset",
  );
  $("#authSwitch").innerHTML =
    which === "login"
      ? 'New around here? <button type="button" class="text-button" data-auth="register">Create an account</button>'
      : 'Already have an account? <button type="button" class="text-button" data-auth="login">Sign in</button>';
}

// Updates every place that shows "me". We only replace what is INSIDE the
// wrappers, so the buttons around them keep working.
function renderMe() {
  const u = state.user;
  $$("[data-me-avatar]").forEach((el) => (el.innerHTML = avatar(u)));
  $("#sideName").textContent = u.name;
  $("#sideHandle").textContent = "@" + u.username;
}

function showApp() {
  $("#splash").classList.add("hidden");
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
  renderMe();
}

async function startSession(result) {
  API.setToken(result.token);
  state.user = result.user;
  posts.clear();
  showApp();
  await navigate("home");
  updateUnread();
  loadSuggestions();
}

function endSession() {
  API.setToken(null);
  state.user = null;
  posts.clear();
  $$(".modal").forEach((m) => m.classList.add("hidden"));
  $$("form").forEach((f) => f.reset());
  history.replaceState(null, "", location.pathname);
  showAuth("login");
}

/* ---------- Router ---------- */
function readRoute() {
  const [page, id] = location.hash.replace(/^#/, "").split("/");
  return { page: PAGES[page] ? page : "home", id };
}

async function navigate(page, id, { fromHistory = false } = {}) {
  state.page = page;
  state.profileId = page === "profile" ? id || state.user._id : null;

  const hash = `#${page}${state.profileId ? `/${state.profileId}` : ""}`;
  if (!fromHistory && location.hash !== hash) history.pushState(null, "", hash);

  $$(".modal").forEach((m) => m.classList.add("hidden"));
  const isOtherProfile =
    page === "profile" && state.profileId !== state.user._id;
  $$(".nav-link, .mobile-nav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.page === page && !isOtherProfile),
  );
  $$(".page").forEach((p) => p.classList.add("hidden"));
  $(`#${page}Page`).classList.remove("hidden");
  $("#pageEyebrow").textContent = PAGES[page][0];
  $("#pageTitle").textContent = PAGES[page][1];
  window.scrollTo(0, 0);

  if (page === "home") await loadFeed(true);
  if (page === "explore") $("#peopleSearch").focus();
  if (page === "notifications") await loadNotifications(true);
  if (page === "profile") await loadProfile();
  if (page === "settings") fillSettings();
}

/* ---------- Posts ---------- */
const mediaHtml = (media = []) =>
  media.length
    ? `<div class="post-media ${media.length > 1 ? "multi" : ""}">${media
        .map((m) =>
          m.mediaType === "video"
            ? `<video controls preload="metadata" src="${esc(m.url)}"></video>`
            : `<img src="${esc(m.url)}" alt="Post media" loading="lazy">`,
        )
        .join("")}</div>`
    : "";

function postCard(p) {
  const u = p.author || {};
  const id = esc(p._id);
  const menu = p.isMine
    ? `<div class="post-menu-wrap">
        <button type="button" class="post-menu" data-action="menu" aria-label="Post options">···</button>
        <div class="post-menu-dropdown hidden">
          <button type="button" data-action="edit" data-id="${id}">Edit post</button>
          <button type="button" class="danger" data-action="trash" data-id="${id}">Move to trash</button>
        </div>
      </div>`
    : "";

  return `<article class="post-card card" data-post="${id}">
    <div class="post-head">
      <button type="button" class="avatar-btn" data-user="${esc(u._id)}" aria-label="Open profile">${avatar(u)}</button>
      <div class="post-author">
        <button type="button" class="link-btn" data-user="${esc(u._id)}">${esc(u.name || "Orbit member")}</button>
        <span>@${esc(u.username || "member")} · ${timeAgo(p.createdAt)}${p.isEdited ? " · edited" : ""}</span>
      </div>
      ${menu}
    </div>
    ${p.postBody ? `<p class="post-text">${esc(p.postBody)}</p>` : ""}
    ${mediaHtml(p.media)}
    <div class="post-stats">
      <span>${p.likesCount || 0} likes</span>
      <span>${p.commentsCount || 0} comments</span>
      <span>${p.resharesCount || 0} reshares</span>
    </div>
    <div class="post-actions">
      <button type="button" class="${p.isLiked ? "liked" : ""}" data-action="like" data-id="${id}">${p.isLiked ? "♥" : "♡"} Like</button>
      <button type="button" data-action="comments" data-id="${id}">Comment</button>
      <button type="button" class="${p.isReshared ? "reshared" : ""}" data-action="reshare" data-id="${id}">↗ Reshare</button>
      <button type="button" class="${p.isSaved ? "saved" : ""}" data-action="save" data-id="${id}">${p.isSaved ? "★ Saved" : "☆ Save"}</button>
    </div>
  </article>`;
}

const renderCards = (list) =>
  list
    .map((p) => {
      posts.set(p._id, p);
      return postCard(p);
    })
    .join("");

// Redraw every copy of one post (the feed and the modal can both show it).
const refreshPost = (id) =>
  $$(`[data-post="${id}"]`).forEach(
    (card) => (card.outerHTML = postCard(posts.get(id))),
  );

async function loadFeed(reset) {
  const box = $("#feedList");
  const more = $("#loadMore");
  const feed = state.feed;
  state.feedPage = reset ? 1 : state.feedPage + 1;
  if (reset) {
    box.innerHTML = loading("Finding your orbit");
    more.classList.add("hidden");
  }
  try {
    const d = await API.get(
      `/api/posts/${feed}?page=${state.feedPage}&limit=10`,
    );
    if (feed !== state.feed) return; // user switched tabs while loading
    const html = renderCards(d.posts);
    if (reset) {
      box.innerHTML =
        html ||
        empty("Your feed is waiting.", "Share a thought or follow someone.");
    } else box.insertAdjacentHTML("beforeend", html);
    more.classList.toggle("hidden", !d.hasMore);
  } catch (e) {
    if (!reset) {
      state.feedPage--;
      return toast(e.message, "error");
    }
    box.innerHTML = `<div class="empty-state">${esc(e.message)}<br><button type="button" class="secondary-btn" data-action="retry-feed">Try again</button></div>`;
  }
}

async function toggle(id, kind) {
  const p = posts.get(id);
  const flag = { like: "isLiked", reshare: "isReshared", save: "isSaved" }[
    kind
  ];
  const on = !p[flag];
  const d = await API.request(`/api/posts/${id}/${kind}`, {
    method: on ? "POST" : "DELETE",
  });
  p[flag] = on;
  if (kind === "like") p.likesCount = d.likesCount;
  if (kind === "reshare") {
    p.resharesCount = Math.max(0, (p.resharesCount || 0) + (on ? 1 : -1));
  }
  refreshPost(id);
  if (
    kind === "save" &&
    !on &&
    state.page === "profile" &&
    state.tab === "saved"
  ) {
    $(`#profilePostList [data-post="${id}"]`)?.remove();
  }
}

function removePost(id) {
  posts.delete(id);
  $$(`[data-post="${id}"]`).forEach((card) => card.remove());
  if (state.commentPost === id) closeModal("commentsModal");
}

/* ---------- Composer ---------- */
function renderPreview() {
  $("#modalPreview").innerHTML = state.files
    .map(
      (f, i) =>
        `<button type="button" class="preview-chip" data-action="remove-file" data-index="${i}">${esc(f.name)} ×</button>`,
    )
    .join("");
}

// Same limits as the backend upload middleware, so users hear about it early.
function checkFiles(files) {
  const videos = files.filter((f) => f.type.startsWith("video/"));
  if (files.length > 10) return "You can add at most 10 files.";
  if (videos.length && files.length > 1) return "A video must be posted alone.";
  if (videos.some((f) => f.size > 50 * 1024 * 1024))
    return "Videos must be 50 MB or smaller.";
  if (files.some((f) => !videos.includes(f) && f.size > 5 * 1024 * 1024))
    return "Each image must be 5 MB or smaller.";
  return "";
}

/* ---------- Profile ---------- */
async function loadProfile() {
  const id = state.profileId;
  const box = $("#profileContent");
  box.innerHTML = loading("Opening profile");
  try {
    const { user: u } = await API.get(`/api/users/${id}`);
    if (id !== state.profileId) return;

    const action = u.isMe
      ? `<button type="button" class="secondary-btn" data-page="settings">Edit profile</button>`
      : `<button type="button" class="${u.isFollowing ? "secondary-btn" : "primary-btn"}" data-action="follow" data-following="${u.isFollowing}">${u.isFollowing ? "Unfollow" : "Follow"}</button>`;
    const tabs = (u.isMe ? ["posts", "saved", "trash"] : ["posts"])
      .map(
        (t) =>
          `<button type="button" class="feed-tab" data-tab="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`,
      )
      .join("");

    box.innerHTML = `<div class="profile-cover"></div>
      <div class="profile-header card">
        ${avatar(u, "profile-avatar")}
        <div class="profile-main">
          <div class="profile-title"><div><h2>${esc(u.name)}</h2><span>@${esc(u.username)}</span></div>${action}</div>
          <p class="profile-bio">${esc(u.bio || "A new voice in the orbit.")}</p>
          <div class="profile-stats">
            <span><b>${u.postsCount}</b> posts</span>
            <button type="button" data-action="people" data-kind="followers"><b>${u.followersCount}</b> followers</button>
            <button type="button" data-action="people" data-kind="following"><b>${u.followingCount}</b> following</button>
          </div>
        </div>
      </div>
      <div class="profile-posts">
        <div class="feed-tabs">${tabs}</div>
        <div class="post-list" id="profilePostList"></div>
        <button type="button" class="load-more hidden" id="moreProfile" data-action="more-profile">Load more</button>
      </div>`;
    await loadTab("posts", true);
  } catch (e) {
    box.innerHTML = empty(e.message);
  }
}

const trashCard = (p) =>
  `<article class="post-card card" data-post="${esc(p._id)}">
    <div class="post-author"><span>Deleted ${timeAgo(p.deletedAt)}</span></div>
    ${p.postBody ? `<p class="post-text">${esc(p.postBody)}</p>` : ""}
    ${mediaHtml(p.media)}
    <div class="post-actions">
      <button type="button" data-action="restore" data-id="${esc(p._id)}">Restore</button>
      <button type="button" data-action="destroy" data-id="${esc(p._id)}">Delete forever</button>
    </div>
  </article>`;

async function loadTab(tab, reset) {
  const list = $("#profilePostList");
  const id = state.profileId;
  state.tab = tab;
  state.tabPage = reset ? 1 : state.tabPage + 1;
  $$("[data-tab]").forEach((b) =>
    b.classList.toggle("active", b.dataset.tab === tab),
  );
  if (reset) {
    list.innerHTML = loading("Loading");
    $("#moreProfile").classList.add("hidden");
  }
  const url = {
    posts: `/api/users/${id}/posts`,
    saved: "/api/posts/saved",
    trash: "/api/posts/trash",
  }[tab];
  try {
    const d = await API.get(`${url}?page=${state.tabPage}&limit=10`);
    if (state.tab !== tab || state.profileId !== id || !list.isConnected)
      return;
    const html =
      tab === "trash" ? d.posts.map(trashCard).join("") : renderCards(d.posts);
    if (reset) {
      list.innerHTML =
        html || empty(tab === "trash" ? "Trash is empty" : "Nothing here yet.");
    } else list.insertAdjacentHTML("beforeend", html);
    $("#moreProfile").classList.toggle("hidden", !d.hasMore);
  } catch (e) {
    list.innerHTML = empty(e.message);
  }
}

/* ---------- People ---------- */
const personRow = (u) =>
  `<button type="button" class="person-card card person-link" data-user="${esc(u._id)}">
    ${avatar(u)}<span class="person-info"><b>${esc(u.name)}</b><span>@${esc(u.username)}</span></span>
  </button>`;

async function loadPeople(reset) {
  const { id, kind } = state.people;
  state.people.page = reset ? 1 : state.people.page + 1;
  const list = $("#peopleList");
  if (reset) {
    list.innerHTML = loading("Loading");
    $("#morePeople").classList.add("hidden");
  }
  const d = await API.get(
    `/api/users/${id}/${kind}?page=${state.people.page}&limit=20`,
  );
  const html = d.users.map(personRow).join("");
  if (reset) list.innerHTML = html || empty("No one here yet.");
  else list.insertAdjacentHTML("beforeend", html);
  $("#morePeople").classList.toggle("hidden", d.users.length < 20);
}

let searchRun = 0;
async function searchUsers(q) {
  const box = $("#searchResults");
  const run = ++searchRun;
  q = q.trim().replace(/^@/, "");
  if (q.length < 2) {
    box.innerHTML = empty("Type at least 2 characters.");
    return;
  }
  try {
    const d = await API.get(`/api/users/search?q=${encodeURIComponent(q)}`);
    if (run !== searchRun) return; // a newer search has started
    box.innerHTML = d.users.length
      ? d.users.map(personRow).join("")
      : empty("No people found.");
  } catch (e) {
    box.innerHTML = empty(e.message);
  }
}

// "People to know": recent authors, excluding me.
async function loadSuggestions() {
  try {
    const d = await API.get("/api/posts/latest?page=1&limit=30");
    const people = new Map(
      d.posts
        .filter((p) => !p.isMine && p.author)
        .map((p) => [p.author._id, p.author]),
    );
    $("#suggestedPeople").innerHTML =
      [...people.values()].slice(0, 4).map(personRow).join("") ||
      '<p class="muted">Try Explore to find people.</p>';
  } catch {}
}

/* ---------- Comments ---------- */
async function openComments(id) {
  state.commentPost = id;
  $("#commentForm").reset();
  $("#commentPostBox").innerHTML = "";
  $("#commentsList").innerHTML = loading("Loading conversation");
  openModal("commentsModal");
  if (!posts.has(id)) {
    const d = await API.get(`/api/posts/${id}`);
    posts.set(id, d.post);
  }
  await loadComments();
}

async function loadComments() {
  const id = state.commentPost;
  const d = await API.get(`/api/posts/${id}/comments`);
  if (id !== state.commentPost) return;
  const p = posts.get(id);
  p.commentsCount = d.comments.length;
  $("#commentPostBox").innerHTML = postCard(p);
  refreshPost(id);
  $("#commentsList").innerHTML = d.comments.length
    ? d.comments
        .map((c) => {
          const mine = c.user?._id === state.user._id;
          return `<div class="comment-item" data-comment="${esc(c._id)}">
            <button type="button" class="avatar-btn" data-user="${esc(c.user?._id)}">${avatar(c.user, "avatar small-avatar")}</button>
            <div>
              <button type="button" class="link-btn" data-user="${esc(c.user?._id)}">${esc(c.user?.name || "Member")}</button>
              <small>@${esc(c.user?.username)} · ${timeAgo(c.createdAt)}</small>
              <p>${esc(c.text)}</p>
              ${mine ? '<div class="comment-tools"><button type="button" data-action="edit-comment">Edit</button><button type="button" class="danger" data-action="delete-comment">Delete</button></div>' : ""}
            </div>
          </div>`;
        })
        .join("")
    : empty("No comments yet.", "Start the conversation.");
}

/* ---------- Notifications ---------- */
const NOTE_TEXT = {
  like: "liked your post",
  comment: "commented on your post",
  follow: "started following you",
  reshare: "reshared your post",
  reply: "replied to your comment",
};

async function loadNotifications(reset) {
  const box = $("#notificationList");
  state.notePage = reset ? 1 : state.notePage + 1;
  if (reset) box.innerHTML = loading("Checking your notifications");
  try {
    const d = await API.get(
      `/api/notifications?page=${state.notePage}&limit=20`,
    );
    const html = d.notifications
      .map(
        (
          n,
        ) => `<div class="notification-item card ${n.isRead ? "" : "unread"}" data-note="${esc(n._id)}" data-type="${esc(n.type)}" data-sender="${esc(n.sender?._id)}" data-target="${esc(n.post?._id)}" tabindex="0">
          <button type="button" class="avatar-btn" data-user="${esc(n.sender?._id)}">${avatar(n.sender)}</button>
          <div class="notification-copy"><p><b>${esc(n.sender?.name || "Someone")}</b> ${NOTE_TEXT[n.type] || "interacted with you"}.</p><small>${timeAgo(n.createdAt)}</small></div>
          <button type="button" class="notification-delete" data-action="delete-note" aria-label="Delete notification">×</button>
        </div>`,
      )
      .join("");
    if (reset) box.innerHTML = html || empty("All caught up.");
    else box.insertAdjacentHTML("beforeend", html);
    $("#moreNotifications").classList.toggle("hidden", !d.hasMore);
  } catch (e) {
    box.innerHTML = empty(e.message);
  }
}

async function openNotification(item) {
  const { note, type, sender, target } = item.dataset;
  if (item.classList.contains("unread")) {
    await API.patch(`/api/notifications/${note}/read`, {});
    item.classList.remove("unread");
    updateUnread();
  }
  if (type === "follow") return navigate("profile", sender);
  if (!target) return toast("That post is no longer available.", "error");
  posts.delete(target); // fetch fresh
  await openComments(target).catch((e) => {
    closeModal("commentsModal");
    throw e;
  });
}

async function updateUnread() {
  try {
    const d = await API.get("/api/notifications?page=1&limit=50");
    const count = d.notifications.filter((n) => !n.isRead).length;
    $$(".nav-badge").forEach((b) => {
      b.textContent = count > 9 ? "9+" : count;
      b.classList.toggle("hidden", !count);
    });
  } catch {}
}

/* ---------- Settings ---------- */
function fillSettings() {
  // form.elements.name, because form.name means the form's own name
  const f = $("#editProfileForm").elements;
  f.name.value = state.user.name;
  f.username.value = state.user.username;
  f.bio.value = state.user.bio || "";
  $("#changePasswordForm").reset();
}

/* ---------- Actions (all buttons with data-action) ---------- */
const actions = {
  compose: () => openModal("composerModal"),
  "pick-media": () => {
    openModal("composerModal");
    $("#postMedia").click();
  },
  "remove-file": (el) => {
    state.files.splice(Number(el.dataset.index), 1);
    renderPreview();
  },
  "more-feed": () => loadFeed(false),
  "retry-feed": () => loadFeed(true),
  "more-profile": () => loadTab(state.tab, false),
  "more-people": () => loadPeople(false),
  "more-notifications": () => loadNotifications(false),

  menu: (el) => {
    const panel = el.nextElementSibling;
    const wasOpen = !panel.classList.contains("hidden");
    closeMenus();
    panel.classList.toggle("hidden", wasOpen);
  },
  like: (el) => toggle(el.dataset.id, "like"),
  reshare: (el) => toggle(el.dataset.id, "reshare"),
  save: (el) => toggle(el.dataset.id, "save"),
  comments: (el) => openComments(el.dataset.id),

  edit: (el) => {
    closeMenus();
    state.editingId = el.dataset.id;
    const body = posts.get(state.editingId).postBody || "";
    $("#editPostForm").elements.postBody.value = body;
    $("#editCharCount").textContent = `${body.length} / 2000`;
    closeModal("commentsModal");
    openModal("editPostModal");
  },
  trash: async (el) => {
    closeMenus();
    if (!confirm("Move this post to trash?")) return;
    await API.del(`/api/posts/${el.dataset.id}`);
    removePost(el.dataset.id);
    toast("Post moved to trash.", "success");
    if (state.page === "profile") await loadProfile();
  },
  restore: async (el) => {
    await API.patch(`/api/posts/${el.dataset.id}/restore`, {});
    toast("Post restored.", "success");
    await loadTab("trash", true);
  },
  destroy: async (el) => {
    if (!confirm("Delete this post forever? This cannot be undone.")) return;
    await API.del(`/api/posts/${el.dataset.id}/permanent`);
    toast("Post permanently deleted.", "success");
    await loadTab("trash", true);
  },
  "delete-all-posts": async () => {
    if (!confirm("Move ALL your posts to trash?")) return;
    await API.del("/api/posts");
    posts.clear();
    toast("All posts moved to trash.", "success");
  },

  follow: async (el) => {
    const following = el.dataset.following === "true";
    await API.request(
      `/api/users/${state.profileId}/${following ? "unfollow" : "follow"}`,
      { method: following ? "DELETE" : "POST" },
    );
    await loadProfile();
  },
  people: async (el) => {
    state.people = { id: state.profileId, kind: el.dataset.kind, page: 1 };
    $("#peopleTitle").textContent =
      el.dataset.kind === "followers" ? "Followers" : "Following";
    openModal("peopleModal");
    await loadPeople(true);
  },

  "edit-comment": async (el) => {
    const item = el.closest("[data-comment]");
    const old = item.querySelector("p").textContent;
    const text = prompt("Edit your comment", old)?.trim();
    if (!text || text === old) return;
    await API.patch(
      `/api/posts/${state.commentPost}/comments/${item.dataset.comment}`,
      { text },
    );
    await loadComments();
  },
  "delete-comment": async (el) => {
    if (!confirm("Delete this comment?")) return;
    const { comment } = el.closest("[data-comment]").dataset;
    await API.del(`/api/posts/${state.commentPost}/comments/${comment}`);
    await loadComments();
  },

  "read-all": async () => {
    await API.patch("/api/notifications/read-all", {});
    $$(".notification-item").forEach((n) => n.classList.remove("unread"));
    updateUnread();
  },
  "clear-notifications": async () => {
    if (!confirm("Delete all notifications?")) return;
    await API.del("/api/notifications/delete-all");
    await loadNotifications(true);
    updateUnread();
  },
  "delete-note": async (el) => {
    const item = el.closest("[data-note]");
    await API.del(`/api/notifications/${item.dataset.note}/delete`);
    item.remove();
    updateUnread();
  },

  logout: async () => {
    await API.post("/api/auth/logout", {}).catch(() => {});
    endSession();
  },
  "logout-all": async () => {
    if (!confirm("Log out of every device?")) return;
    await API.post("/api/auth/logout-all", {});
    endSession();
  },
};

const busy = new Set(); // stops double clicks sending a request twice
async function run(el, task) {
  if (el && busy.has(el)) return;
  busy.add(el);
  try {
    await task();
  } catch (e) {
    toast(e.message, "error");
  } finally {
    busy.delete(el);
  }
}

document.addEventListener("click", (e) => {
  const t = e.target;
  if (!t.closest(".post-menu-wrap")) closeMenus();

  // Order matters: the most specific targets come first.
  let el;
  if ((el = t.closest("[data-action]")))
    return run(el, () => actions[el.dataset.action](el));
  if ((el = t.closest("[data-auth]"))) return showAuth(el.dataset.auth);
  if ((el = t.closest("[data-close]"))) return closeModal(el.dataset.close);
  if ((el = t.closest("[data-user]")))
    return run(el, () => navigate("profile", el.dataset.user));
  if ((el = t.closest("[data-page]")))
    return run(el, () => navigate(el.dataset.page));
  if ((el = t.closest("[data-tab]")))
    return run(el, () => loadTab(el.dataset.tab, true));
  if ((el = t.closest("[data-feed]"))) {
    state.feed = el.dataset.feed;
    $$("[data-feed]").forEach((b) => b.classList.toggle("active", b === el));
    return loadFeed(true);
  }
  if ((el = t.closest("[data-note]")))
    return run(el, () => openNotification(el));
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeMenus();
    $$(".modal").forEach((m) => m.classList.add("hidden"));
  }
  if (e.key === "Enter" && e.target.matches("[data-note]")) e.target.click();
});

/* ---------- Forms ---------- */
function onSubmit(selector, handler) {
  $(selector).addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const button = form.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    try {
      await handler(Object.fromEntries(new FormData(form)), form);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit("#loginForm", async (data, form) => {
  try {
    await startSession(await API.post("/api/auth/login", data));
    form.reset();
  } catch (e) {
    if (e.message !== "Verify your email") throw e;
    if (data.identifier.includes("@")) {
      $("#verifyForm").elements.email.value = data.identifier;
    }
    showAuth("verify");
    toast("Verify your email. Tap “Resend code” if you need a new one.");
  }
});

onSubmit("#registerForm", async (data) => {
  await API.post("/api/auth/register", data);
  $("#verifyForm").elements.email.value = data.email;
  showAuth("verify");
  toast("Verification code sent. Check your email.", "success");
});

onSubmit("#verifyForm", async (data, form) => {
  await startSession(await API.post("/api/auth/verify", data));
  form.reset();
});

onSubmit("#forgotForm", async (data) => {
  await API.post("/api/auth/forgot-password", data);
  showAuth("reset");
  $("#resetForm").elements.email.value = data.email;
  toast("If the account exists, a reset code has been sent.", "success");
});

onSubmit("#resetForm", async (data, form) => {
  await API.post("/api/auth/reset-password", data);
  form.reset();
  showAuth("login");
  toast("Password updated. Please sign in.", "success");
});

$("#resendCode").addEventListener("click", async () => {
  try {
    await API.post("/api/auth/resend", {
      email: $("#verifyForm").elements.email.value,
    });
    toast(
      "If the account is awaiting verification, a code was sent.",
      "success",
    );
  } catch (e) {
    toast(e.message, "error");
  }
});

onSubmit("#postForm", async (data, form) => {
  const text = data.postBody.trim();
  if (!text && !state.files.length)
    throw new Error("Write something or add media first.");
  const body = new FormData();
  if (text) body.append("postBody", text);
  state.files.forEach((f) => body.append("media", f));
  await API.upload("/api/posts", body);

  form.reset();
  state.files = [];
  renderPreview();
  $("#charCount").textContent = "0 / 2000";
  closeModal("composerModal");
  toast("Your post is out in the world.", "success");
  state.feed = "latest";
  $$("[data-feed]").forEach((b) =>
    b.classList.toggle("active", b.dataset.feed === "latest"),
  );
  if (state.page === "home") await loadFeed(true);
  else await navigate("home");
});

onSubmit("#editPostForm", async (data) => {
  const id = state.editingId;
  const postBody = data.postBody.trim();
  await API.patch(`/api/posts/${id}`, { postBody });
  Object.assign(posts.get(id), { postBody, isEdited: true });
  refreshPost(id);
  closeModal("editPostModal");
  toast("Post updated.", "success");
});

onSubmit("#commentForm", async (data, form) => {
  await API.post(`/api/posts/${state.commentPost}/comments`, data);
  form.reset();
  await loadComments();
});

onSubmit("#editProfileForm", async (data) => {
  const d = await API.patch("/api/users/me", data);
  state.user = { ...state.user, ...d.user };
  renderMe();
  fillSettings();
  toast("Profile updated.", "success");
});

onSubmit("#changePasswordForm", async (data, form) => {
  const { oldPassword, newPassword, confirmPassword } = data;
  if (newPassword !== confirmPassword)
    throw new Error("The new passwords do not match.");
  const d = await API.patch("/api/auth/change-password", {
    oldPassword,
    newPassword,
  });
  API.setToken(d.token);
  form.reset();
  toast("Password updated. Other devices were signed out.", "success");
});

/* ---------- Inputs ---------- */
$("#postMedia").addEventListener("change", (e) => {
  const files = [...state.files, ...e.target.files];
  const problem = checkFiles(files);
  if (problem) toast(problem, "error");
  else state.files = files;
  e.target.value = "";
  renderPreview();
});

$("#avatarInput").addEventListener("change", (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (file.size > 5 * 1024 * 1024)
    return toast("Your picture must be 5 MB or smaller.", "error");
  run(e.target, async () => {
    toast("Uploading photo...");
    const body = new FormData();
    body.append("media", file);
    const d = await API.upload("/api/users/me/avatar", body, "PATCH");
    state.user = { ...state.user, ...d.user };
    posts.clear();
    renderMe();
    toast("Profile picture updated.", "success");
  });
});

$("#postForm textarea").addEventListener("input", (e) => {
  $("#charCount").textContent = `${e.target.value.length} / 2000`;
});
$("#editPostForm textarea").addEventListener("input", (e) => {
  $("#editCharCount").textContent = `${e.target.value.length} / 2000`;
});

let searchTimer;
$("#peopleSearch").addEventListener("input", (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => searchUsers(e.target.value), 300);
});
$("#globalSearch").addEventListener("keydown", async (e) => {
  if (e.key !== "Enter") return;
  const q = e.target.value;
  await navigate("explore");
  $("#peopleSearch").value = q;
  searchUsers(q);
});

window.addEventListener("popstate", () => {
  if (!state.user) return;
  const route = readRoute();
  navigate(route.page, route.id, { fromHistory: true });
});
window.addEventListener("orbit:session-expired", () => {
  if (!state.user) return;
  endSession();
  toast("Your session expired. Please sign in again.", "error");
});

/* ---------- Start ---------- */
async function boot() {
  $("#splash").classList.remove("hidden");
  $("#splashRetry").classList.add("hidden");
  $("#splashText").textContent = "Loading Orbit...";
  // A free server sleeps when idle and needs a while to wake up.
  const slow = setTimeout(() => {
    $("#splashText").textContent =
      "Waking up the server, this can take about a minute...";
  }, 4000);
  try {
    await API.refresh();
    state.user = (await API.get("/api/auth/me")).user;
    showApp();
    const route = readRoute();
    await navigate(route.page, route.id, { fromHistory: true });
    updateUnread();
    loadSuggestions();
  } catch (e) {
    if (e.status === 401) showAuth("login");
    else {
      // network or server problem: do not pretend the user is logged out
      $("#splashText").textContent = e.message;
      $("#splashRetry").classList.remove("hidden");
    }
  } finally {
    clearTimeout(slow);
  }
}
$("#splashRetry").addEventListener("click", boot);
boot();
