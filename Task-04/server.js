
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3004;
const DATA_FILE = path.join(__dirname, "messages.json");

app.use(express.static(path.join(__dirname, "public")));

function loadMessages() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify({}));
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch (error) {
    console.error("Could not read message history:", error);
    return {};
  }
}

let chatHistory = loadMessages();
const onlineUsers = new Map();

function saveMessages() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(chatHistory, null, 2));
}

function cleanText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join_room", ({ username, room } = {}) => {
    username = cleanText(username, 20);
    room = cleanText(room, 30);

    if (!username || !room) {
      socket.emit("join_error", "Please enter a username and room.");
      return;
    }

    if (socket.data.room) {
      socket.leave(socket.data.room);
      onlineUsers.delete(socket.id);
      io.to(socket.data.room).emit(
        "users_update",
        getRoomUsers(socket.data.room)
      );
    }

    socket.data.username = username;
    socket.data.room = room;

    socket.join(room);
    onlineUsers.set(socket.id, { username, room });

    if (!chatHistory[room]) {
      chatHistory[room] = [];
    }

    socket.emit("chat_history", chatHistory[room].slice(-100));

    io.to(room).emit("users_update", getRoomUsers(room));

    io.to(room).emit("system_message", {
      text: `${username} joined the room`,
      time: new Date().toISOString()
    });

    console.log(`${username} joined ${room}`);
  });

  socket.on("send_message", (text) => {
    const username = socket.data.username;
    const room = socket.data.room;

    if (!username || !room) return;

    text = cleanText(text, 1000);
    if (!text) return;

    const message = {
      id: `${Date.now()}-${socket.id}`,
      username,
      text,
      time: new Date().toISOString()
    };

    if (!chatHistory[room]) {
      chatHistory[room] = [];
    }

    chatHistory[room].push(message);
    chatHistory[room] = chatHistory[room].slice(-200);

    saveMessages();
    io.to(room).emit("receive_message", message);
  });

  socket.on("disconnect", () => {
    const user = onlineUsers.get(socket.id);

    if (user) {
      onlineUsers.delete(socket.id);

      io.to(user.room).emit("users_update", getRoomUsers(user.room));

      io.to(user.room).emit("system_message", {
        text: `${user.username} left the room`,
        time: new Date().toISOString()
      });
    }

    console.log("User disconnected:", socket.id);
  });
});

function getRoomUsers(room) {
  return [...onlineUsers.values()]
    .filter(user => user.room === room)
    .map(user => user.username);
}

server.listen(PORT, () => {
  console.log(`Task-04 running at http://localhost:${PORT}`);
});
