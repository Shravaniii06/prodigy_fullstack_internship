
const $ = id => document.getElementById(id);

let currentUser = localStorage.getItem("socially_user") || "";
let isRegister = false;
let selectedPostId = null;
let activeProfile = "";

const authScreen = $("authScreen");
const app = $("app");

function escapeHTML(value) {
  return String(value || "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-user": currentUser,
      ...(options.headers || {})
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

function avatarHTML(user, size = "") {
  const initial = escapeHTML((user.name || user.username || "U").charAt(0).toUpperCase());

  if (user.avatar) {
    return `<div class="small-avatar ${size}"><img src="${escapeHTML(user.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%" onerror="this.remove()"></div>`;
  }

  return `<div class="small-avatar ${size}">${initial}</div>`;
}

function timeAgo(dateValue) {
  const seconds = Math.floor((Date.now() - new Date(dateValue).getTime()) / 1000);

  if (!Number.isFinite(seconds) || seconds < 0) return "just now";
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

  return new Date(dateValue).toLocaleDateString();
}

// Authentication mode
$("switchBtn").addEventListener("click", () => {
  isRegister = !isRegister;

  $("nameField").classList.toggle("hidden", !isRegister);
  $("authTitle").textContent = isRegister ? "Join the community." : "Hello again.";
  $("authSubtitle").textContent = isRegister
    ? "Create your account and share your story."
    : "Sign in to see what's happening.";
  $("authSubmit").innerHTML = isRegister
    ? 'Create account <span>→</span>'
    : 'Sign in <span>→</span>';
  $("switchAuth").innerHTML = isRegister
    ? 'Already a member? <button type="button" id="switchBtn">Sign in</button>'
    : 'New here? <button type="button" id="switchBtn">Create an account</button>';

  $("switchBtn").addEventListener("click", () => {
    isRegister = !isRegister;
    $("nameField").classList.toggle("hidden", !isRegister);
    $("authTitle").textContent = isRegister ? "Join the community." : "Hello again.";
    $("authSubtitle").textContent = isRegister
      ? "Create your account and share your story."
      : "Sign in to see what's happening.";
    $("authSubmit").innerHTML = isRegister
      ? 'Create account <span>→</span>'
      : 'Sign in <span>→</span>';
    $("switchAuth").innerHTML = isRegister
      ? 'Already a member? <button type="button" id="switchBtn">Sign in</button>'
      : 'New here? <button type="button" id="switchBtn">Create an account</button>';
    bindSwitchButton();
  });

  $("authError").textContent = "";
});

function bindSwitchButton() {
  $("switchBtn").addEventListener("click", () => {
    isRegister = !isRegister;
    $("nameField").classList.toggle("hidden", !isRegister);
    $("authTitle").textContent = isRegister ? "Join the community." : "Hello again.";
    $("authSubtitle").textContent = isRegister
      ? "Create your account and share your story."
      : "Sign in to see what's happening.";
    $("authSubmit").innerHTML = isRegister
      ? 'Create account <span>→</span>'
      : 'Sign in <span>→</span>';
    $("switchAuth").innerHTML = isRegister
      ? 'Already a member? <button type="button" id="switchBtn">Sign in</button>'
      : 'New here? <button type="button" id="switchBtn">Create an account</button>';
    bindSwitchButton();
  });
}

$("authForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("authError").textContent = "";

  const username = $("authUsername").value.trim();
  const password = $("authPassword").value;
  const name = $("nameInput").value.trim();

  try {
    const result = await api(
      isRegister ? "/api/register" : "/api/login",
      {
        method: "POST",
        body: JSON.stringify({ username, password, name })
      }
    );

    currentUser = result.user.username;
    localStorage.setItem("socially_user", currentUser);
    await enterApp();
  } catch (error) {
    $("authError").textContent = error.message;
  }
});

// Enter application
async function enterApp() {
  try {
    const profile = await api(`/api/users/${encodeURIComponent(currentUser)}`);

    if (!profile.user.isMe) throw new Error("Invalid session.");

    authScreen.classList.add("hidden");
    app.classList.remove("hidden");

    $("sidebarName").textContent = profile.user.name;
    $("sidebarUsername").textContent = "@" + profile.user.username;
    $("sidebarAvatar").textContent = profile.user.name.charAt(0).toUpperCase();
    $("createAvatar").textContent = profile.user.name.charAt(0).toUpperCase();

    await loadFeed();
    await loadMyStats();
    showPage("feed");
  } catch (error) {
    logout();
  }
}

function logout() {
  currentUser = "";
  localStorage.removeItem("socially_user");
  app.classList.add("hidden");
  authScreen.classList.remove("hidden");
  $("authForm").reset();
  $("authError").textContent = "";
}

// Navigation
document.querySelectorAll(".nav-btn").forEach(button => {
  button.addEventListener("click", () => showPage(button.dataset.page));
});

function showPage(page) {
  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  ["feed", "explore", "profile"].forEach(name => {
    $(name + "Page").classList.toggle("hidden", name !== page);
  });

  $("pageTitle").textContent = {
    feed: "Home Feed",
    explore: "Explore People",
    profile: "My Profile"
  }[page];

  if (page === "feed") loadFeed();
  if (page === "profile") loadProfile(currentUser);
}

$("logoutBtn").addEventListener("click", logout);

// Feed
async function loadFeed() {
  try {
    const posts = await api("/api/posts");
    const container = $("feedPosts");

    if (!posts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <strong>Your feed is waiting ♡</strong>
          Be the first to share a little moment.
        </div>`;
      return;
    }

    container.innerHTML = posts.map(post => renderPost(post)).join("");
  } catch (error) {
    $("feedPosts").innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
  }
}

function renderPost(post) {
  const author = post.author || { username: post.username, name: post.username };

  const image = post.image
    ? `<img class="post-image" src="${escapeHTML(post.image)}" alt="Post image" loading="lazy" onerror="this.style.display='none'">`
    : "";

  return `
    <article class="post-card" data-post-id="${escapeHTML(post.id)}">
      <div class="post-header">
        ${avatarHTML(author)}
        <div class="post-author">
          <strong>${escapeHTML(author.name)}</strong>
          <span>@${escapeHTML(post.username)} · ${escapeHTML(timeAgo(post.createdAt))}</span>
        </div>
      </div>

      ${image}

      ${post.caption ? `<p class="post-caption">${escapeHTML(post.caption)}</p>` : ""}

      <div class="post-actions">
        <button class="action-btn ${post.liked ? "liked" : ""}" data-action="like" data-id="${escapeHTML(post.id)}">
          ${post.liked ? "♥" : "♡"} ${post.likesCount} Likes
        </button>
        <button class="action-btn" data-action="comments" data-id="${escapeHTML(post.id)}">
          ♧ ${post.commentsCount} Comments
        </button>
        <span class="post-date">${escapeHTML(new Date(post.createdAt).toLocaleDateString())}</span>
      </div>
    </article>
  `;
}

$("feedPosts").addEventListener("click", async event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;

  if (button.dataset.action === "like") {
    try {
      await api(`/api/posts/${encodeURIComponent(id)}/like`, {
        method: "POST",
        body: JSON.stringify({})
      });
      await loadFeed();
    } catch (error) {
      alert(error.message);
    }
  }

  if (button.dataset.action === "comments") {
    openComments(id);
  }
});

// Create post
function openPostModal() {
  $("postForm").reset();
  $("postError").textContent = "";
  $("postModal").classList.remove("hidden");
}

$("sidebarCreate").addEventListener("click", openPostModal);
$("mobileCreate").addEventListener("click", openPostModal);
$("quickCreate").addEventListener("click", openPostModal);
$("createPrompt").addEventListener("click", openPostModal);

$("postForm").addEventListener("submit", async event => {
  event.preventDefault();

  $("postError").textContent = "";

  const caption = $("captionInput").value.trim();
  const image = $("imageInput").value.trim();

  try {
    await api("/api/posts", {
      method: "POST",
      body: JSON.stringify({ caption, image })
    });

    $("postModal").classList.add("hidden");
    $("postForm").reset();
    showPage("feed");
    await loadMyStats();
  } catch (error) {
    $("postError").textContent = error.message;
  }
});

// Comments
async function openComments(postId) {
  selectedPostId = postId;
  $("commentsModal").classList.remove("hidden");
  $("commentsList").innerHTML = `<p class="muted">Loading comments...</p>`;
  $("commentError").textContent = "";

  try {
    const posts = await api("/api/posts");
    const post = posts.find(item => item.id === postId);

    if (!post) throw new Error("Post not found.");

    if (!post.comments.length) {
      $("commentsList").innerHTML = `<p class="muted">No comments yet. Start the conversation!</p>`;
    } else {
      $("commentsList").innerHTML = post.comments.map(comment => `
        <div class="comment-item">
          <strong>@${escapeHTML(comment.username)}</strong>
          ${escapeHTML(comment.text)}
          <div class="muted tiny">${escapeHTML(timeAgo(comment.createdAt))}</div>
        </div>
      `).join("");
    }
  } catch (error) {
    $("commentsList").textContent = error.message;
  }
}

$("commentForm").addEventListener("submit", async event => {
  event.preventDefault();

  const text = $("commentInput").value.trim();
  if (!text || !selectedPostId) return;

  try {
    await api(`/api/posts/${encodeURIComponent(selectedPostId)}/comments`, {
      method: "POST",
      body: JSON.stringify({ text })
    });

    $("commentInput").value = "";
    await openComments(selectedPostId);
    await loadFeed();
  } catch (error) {
    $("commentError").textContent = error.message;
  }
});

// Search users
let searchTimer;

$("searchInput").addEventListener("input", () => {
  clearTimeout(searchTimer);

  const query = $("searchInput").value.trim();

  if (!query) {
    $("searchResults").innerHTML =
      `<p class="muted">Search for people to discover their profiles.</p>`;
    return;
  }

  searchTimer = setTimeout(() => searchUsers(query), 300);
});

async function searchUsers(query) {
  try {
    const users = await api(`/api/users/search?q=${encodeURIComponent(query)}`);

    if (!users.length) {
      $("searchResults").innerHTML =
        `<div class="empty-state">No people found.</div>`;
      return;
    }

    $("searchResults").innerHTML = users.map(user => `
      <div class="person-card">
        ${avatarHTML(user)}
        <div class="person-details" data-profile="${escapeHTML(user.username)}">
          <strong>${escapeHTML(user.name)}</strong>
          <span>@${escapeHTML(user.username)} · ${user.followers} followers</span>
        </div>
        <button class="follow-btn" data-follow="${escapeHTML(user.username)}">View</button>
      </div>
    `).join("");
  } catch (error) {
    $("searchResults").textContent = error.message;
  }
}

$("searchResults").addEventListener("click", event => {
  const profile = event.target.closest("[data-profile]");
  if (profile) loadProfile(profile.dataset.profile);
});

// Profile
async function loadProfile(username) {
  try {
    const data = await api(`/api/users/${encodeURIComponent(username)}`);
    activeProfile = username;

    const user = data.user;

    const avatar = user.avatar
      ? `<div class="profile-avatar"><img src="${escapeHTML(user.avatar)}" alt="Profile photo"></div>`
      : `<div class="profile-avatar">${escapeHTML(user.name.charAt(0).toUpperCase())}</div>`;

    $("profileContent").innerHTML = `
      <div class="profile-wrap">
        <div class="profile-top">
          ${avatar}
          <div class="profile-info">
            <h2>${escapeHTML(user.name)}</h2>
            <p>@${escapeHTML(user.username)}</p>
            <p>${escapeHTML(user.bio || "")}</p>

            <div class="profile-stats">
              <span><strong>${user.posts}</strong> Posts</span>
              <span><strong id="profileFollowers">${user.followers}</strong> Followers</span>
              <span><strong>${user.following}</strong> Following</span>
            </div>

            ${user.isMe
              ? `<button class="profile-follow" id="editProfileBtn">Edit Profile</button>`
              : `<button class="profile-follow" id="profileFollowBtn">${user.isFollowing ? "Following · Unfollow" : "Follow +"}</button>`
            }
          </div>
        </div>

        <h3 class="profile-section-title">Your moments</h3>

        <div class="profile-post-grid">
          ${data.posts.length ? data.posts.map(post => `
            <div class="profile-post">
              ${post.image
                ? `<img src="${escapeHTML(post.image)}" alt="Post">`
                : `<div class="profile-post-text">${escapeHTML(post.caption || "♡")}</div>`
              }
            </div>
          `).join("") : `<div class="empty-state">No posts shared yet.</div>`}
        </div>
      </div>
    `;

    $("profilePage").classList.remove("hidden");
    $("feedPage").classList.add("hidden");
    $("explorePage").classList.add("hidden");

    document.querySelectorAll(".nav-btn").forEach(button => {
      button.classList.toggle("active", button.dataset.page === "profile");
    });

    $("pageTitle").textContent =
      user.isMe ? "My Profile" : `${user.name}'s Profile`;

    const followButton = $("profileFollowBtn");

    if (followButton) {
      followButton.addEventListener("click", async () => {
        try {
          await api(`/api/users/${encodeURIComponent(username)}/follow`, {
            method: "POST",
            body: JSON.stringify({})
          });
          await loadProfile(username);
        } catch (error) {
          alert(error.message);
        }
      });
    }

    const editButton = $("editProfileBtn");

    if (editButton) {
      editButton.addEventListener("click", () => editProfile(user));
    }

  } catch (error) {
    alert(error.message);
  }
}

// Edit profile
function editProfile(user) {
  const name = prompt("Enter your display name:", user.name);
  if (name === null) return;

  const bio = prompt("Write your bio:", user.bio || "");
  if (bio === null) return;

  const avatar = prompt("Enter a public profile image URL (optional):", user.avatar || "");
  if (avatar === null) return;

  api("/api/profile", {
    method: "PUT",
    body: JSON.stringify({ name, bio, avatar })
  })
    .then(async () => {
      await enterApp();
      await loadProfile(currentUser);
    })
    .catch(error => alert(error.message));
}

// Stats
async function loadMyStats() {
  try {
    const data = await api(`/api/users/${encodeURIComponent(currentUser)}`);

    $("myPostCount").textContent = data.user.posts;
    $("myFollowerCount").textContent = data.user.followers;
    $("myFollowingCount").textContent = data.user.following;
  } catch (error) {
    console.error(error);
  }
}

// Modal close controls
document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    $(button.dataset.close).classList.add("hidden");
  });
});

document.querySelectorAll(".modal-overlay").forEach(overlay => {
  overlay.addEventListener("click", event => {
    if (event.target === overlay) {
      overlay.classList.add("hidden");
    }
  });
});

// Keep session after refresh
if (currentUser) {
  enterApp();
}
