
const socket = io();

const joinScreen = document.getElementById("joinScreen");
const chatScreen = document.getElementById("chatScreen");
const joinForm = document.getElementById("joinForm");
const usernameInput = document.getElementById("username");
const roomSelect = document.getElementById("room");
const joinError = document.getElementById("joinError");

const profileName = document.getElementById("profileName");
const profileAvatar = document.getElementById("profileAvatar");
const roomTitle = document.getElementById("roomTitle");
const messagesArea = document.getElementById("messagesArea");
const messagesContainer = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const onlineUsers = document.getElementById("onlineUsers");
const onlineCount = document.getElementById("onlineCount");

let currentUsername = "";
let currentRoom = "";

const roomNames = {
  general: "General",
  friends: "Friends",
  tech: "Technology",
  random: "Random"
};

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function scrollToBottom() {
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

function showChat() {
  joinScreen.classList.add("hidden");
  chatScreen.classList.remove("hidden");
}

function showJoinScreen() {
  chatScreen.classList.add("hidden");
  joinScreen.classList.remove("hidden");
  messagesContainer.innerHTML = "";
  onlineUsers.innerHTML = "";
  joinError.textContent = "";
}

function joinRoom(username, room) {
  currentUsername = username;
  currentRoom = room;

  profileName.textContent = username;
  profileAvatar.textContent = username.charAt(0).toUpperCase();
  roomTitle.textContent = "# " + roomNames[room];

  document.querySelectorAll(".room-btn").forEach(button => {
    button.classList.toggle("active", button.dataset.room === room);
  });

  messagesContainer.innerHTML = "";
  showChat();

  socket.emit("join_room", { username, room });
}

joinForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const username = usernameInput.value.trim();
  const room = roomSelect.value;

  if (!username) {
    joinError.textContent = "Please enter your name.";
    return;
  }

  joinError.textContent = "";
  joinRoom(username, room);
});

document.querySelectorAll(".room-btn").forEach(button => {
  button.addEventListener("click", () => {
    const room = button.dataset.room;

    if (room === currentRoom) return;

    joinRoom(currentUsername, room);
  });
});

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const text = messageInput.value.trim();
  if (!text) return;

  socket.emit("send_message", text);
  messageInput.value = "";
  messageInput.focus();
});

function addMessage(message) {
  const isMine = message.username === currentUsername;
  const messageElement = document.createElement("div");

  messageElement.className = `message ${isMine ? "mine" : ""}`;

  messageElement.innerHTML = `
    <div class="mini-avatar">${escapeHTML(message.username.charAt(0).toUpperCase())}</div>
    <div class="message-content">
      <div class="message-meta">
        <strong>${escapeHTML(message.username)}</strong>
        <time>${escapeHTML(formatTime(message.time))}</time>
      </div>
      <div class="message-bubble">${escapeHTML(message.text)}</div>
    </div>
  `;

  messagesContainer.appendChild(messageElement);
  scrollToBottom();
}

function addSystemMessage(message) {
  const element = document.createElement("div");
  element.className = "system-message";
  element.textContent = `${message.text} · ${formatTime(message.time)}`;
  messagesContainer.appendChild(element);
  scrollToBottom();
}

socket.on("chat_history", (history) => {
  messagesContainer.innerHTML = "";

  history.forEach(message => addMessage(message));
  scrollToBottom();
});

socket.on("receive_message", (message) => {
  addMessage(message);
});

socket.on("system_message", (message) => {
  addSystemMessage(message);
});

socket.on("users_update", (users) => {
  onlineCount.textContent = users.length;
  onlineUsers.innerHTML = "";

  users.forEach(username => {
    const userElement = document.createElement("div");
    userElement.className = "online-user";

    userElement.innerHTML = `
      <div class="mini-avatar">${escapeHTML(username.charAt(0).toUpperCase())}</div>
      <span>${escapeHTML(username)}</span>
      <i class="user-status"></i>
    `;

    onlineUsers.appendChild(userElement);
  });
});

socket.on("join_error", (message) => {
  joinError.textContent = message;
  showJoinScreen();
});

socket.on("connect_error", () => {
  joinError.textContent = "Unable to connect. Please refresh and try again.";
});

document.getElementById("leaveBtn").addEventListener("click", () => {
  socket.disconnect();
  currentUsername = "";
  currentRoom = "";
  showJoinScreen();
  socket.connect();
});
