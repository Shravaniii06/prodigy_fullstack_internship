
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = 3005;
const DB_FILE = path.join(__dirname, "social-data.json");

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

function createId() {
  return crypto.randomBytes(12).toString("hex");
}

function loadDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      const initial = { users: [], posts: [] };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }

    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (error) {
    console.error("Database error:", error);
    return { users: [], posts: [] };
  }
}

let db = loadDB();

function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function clean(value, max = 500) {
  return String(value || "").trim().slice(0, max);
}

function findUser(username) {
  return db.users.find(
    user => user.username.toLowerCase() === username.toLowerCase()
  );
}

function publicUser(user) {
  return {
    username: user.username,
    name: user.name,
    bio: user.bio,
    avatar: user.avatar,
    followers: user.followers.length,
    following: user.following.length,
    posts: db.posts.filter(post => post.username === user.username).length
  };
}

function getPost(post, viewer) {
  return {
    ...post,
    liked: post.likes.includes(viewer),
    likesCount: post.likes.length,
    commentsCount: post.comments.length,
    author: publicUser(findUser(post.username))
  };
}

function auth(req, res, next) {
  const username = clean(req.headers["x-user"], 20);
  const user = findUser(username);

  if (!user) {
    return res.status(401).json({ error: "Please login first." });
  }

  req.user = user;
  next();
}

// Register
app.post("/api/register", (req, res) => {
  const username = clean(req.body.username, 20);
  const name = clean(req.body.name, 40);
  const password = String(req.body.password || "");

  if (!username || !name || !password) {
    return res.status(400).json({ error: "All fields are required." });
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({
      error: "Username can contain only letters, numbers and underscores."
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: "Password must be at least 6 characters."
    });
  }

  if (findUser(username)) {
    return res.status(409).json({ error: "Username already exists." });
  }

  const user = {
    username,
    name,
    password,
    bio: "Living my story ✨",
    avatar: "",
    followers: [],
    following: []
  };

  db.users.push(user);
  saveDB();

  res.status(201).json({
    message: "Account created successfully.",
    user: publicUser(user)
  });
});

// Login
app.post("/api/login", (req, res) => {
  const username = clean(req.body.username, 20);
  const password = String(req.body.password || "");
  const user = findUser(username);

  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Invalid username or password." });
  }

  res.json({
    message: "Login successful.",
    user: publicUser(user)
  });
});

// Get feed
app.get("/api/posts", auth, (req, res) => {
  const posts = [...db.posts]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(post => getPost(post, req.user.username));

  res.json(posts);
});

// Create post
app.post("/api/posts", auth, (req, res) => {
  const caption = clean(req.body.caption, 500);
  const image = clean(req.body.image, 1000000);

  if (!caption && !image) {
    return res.status(400).json({ error: "Add a caption or image." });
  }

  if (image && !/^https?:\/\/|^data:image\/(png|jpeg|jpg|webp);base64,/i.test(image)) {
    return res.status(400).json({ error: "Please provide a valid image URL." });
  }

  const post = {
    id: createId(),
    username: req.user.username,
    caption,
    image,
    createdAt: new Date().toISOString(),
    likes: [],
    comments: []
  };

  db.posts.push(post);
  saveDB();

  res.status(201).json(getPost(post, req.user.username));
});

// Like / unlike
app.post("/api/posts/:id/like", auth, (req, res) => {
  const post = db.posts.find(item => item.id === req.params.id);

  if (!post) {
    return res.status(404).json({ error: "Post not found." });
  }

  const username = req.user.username;
  const index = post.likes.indexOf(username);

  if (index === -1) {
    post.likes.push(username);
  } else {
    post.likes.splice(index, 1);
  }

  saveDB();

  res.json({
    liked: post.likes.includes(username),
    likesCount: post.likes.length
  });
});

// Add comment
app.post("/api/posts/:id/comments", auth, (req, res) => {
  const post = db.posts.find(item => item.id === req.params.id);
  const text = clean(req.body.text, 300);

  if (!post) {
    return res.status(404).json({ error: "Post not found." });
  }

  if (!text) {
    return res.status(400).json({ error: "Comment cannot be empty." });
  }

  const comment = {
    id: createId(),
    username: req.user.username,
    text,
    createdAt: new Date().toISOString()
  };

  post.comments.push(comment);
  saveDB();

  res.status(201).json(comment);
});

// Search users
app.get("/api/users/search", auth, (req, res) => {
  const query = clean(req.query.q, 30).toLowerCase();

  const users = db.users
    .filter(user =>
      user.username.toLowerCase().includes(query) ||
      user.name.toLowerCase().includes(query)
    )
    .filter(user => user.username !== req.user.username)
    .slice(0, 20)
    .map(publicUser);

  res.json(users);
});

// Profile
app.get("/api/users/:username", auth, (req, res) => {
  const user = findUser(req.params.username);

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const posts = db.posts
    .filter(post => post.username === user.username)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(post => getPost(post, req.user.username));

  res.json({
    user: {
      ...publicUser(user),
      isFollowing: user.followers.includes(req.user.username),
      isMe: user.username === req.user.username
    },
    posts
  });
});

// Follow / unfollow
app.post("/api/users/:username/follow", auth, (req, res) => {
  const target = findUser(req.params.username);
  const current = req.user;

  if (!target) {
    return res.status(404).json({ error: "User not found." });
  }

  if (target.username === current.username) {
    return res.status(400).json({ error: "You cannot follow yourself." });
  }

  const alreadyFollowing = current.following.includes(target.username);

  if (alreadyFollowing) {
    current.following = current.following.filter(
      name => name !== target.username
    );
    target.followers = target.followers.filter(
      name => name !== current.username
    );
  } else {
    current.following.push(target.username);
    target.followers.push(current.username);
  }

  saveDB();

  res.json({
    following: !alreadyFollowing,
    followers: target.followers.length
  });
});

// Update profile
app.put("/api/profile", auth, (req, res) => {
  const name = clean(req.body.name, 40);
  const bio = clean(req.body.bio, 160);
  const avatar = clean(req.body.avatar, 2000);

  if (!name) {
    return res.status(400).json({ error: "Name is required." });
  }

  if (avatar && !/^https?:\/\//i.test(avatar)) {
    return res.status(400).json({ error: "Avatar must be an image URL." });
  }

  req.user.name = name;
  req.user.bio = bio;
  req.user.avatar = avatar;

  saveDB();

  res.json(publicUser(req.user));
});

app.listen(PORT, () => {
  console.log(`Task-05 running at http://localhost:${PORT}`);
});
