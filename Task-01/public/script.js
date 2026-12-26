
const authForm = document.getElementById("authForm");
const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const nameField = document.getElementById("nameField");
const formTitle = document.getElementById("formTitle");
const formSubtitle = document.getElementById("formSubtitle");
const submitBtn = document.getElementById("submitBtn");
const message = document.getElementById("message");

let mode = "login";

function showMessage(text, success = false) {
  message.textContent = text;
  message.style.color = success ? "#159653" : "#d34444";
}

function setMode(newMode) {
  mode = newMode;
  const isRegister = mode === "register";

  loginTab.classList.toggle("active", !isRegister);
  registerTab.classList.toggle("active", isRegister);
  nameField.classList.toggle("hidden", !isRegister);

  document.getElementById("name").required = isRegister;

  formTitle.textContent = isRegister ? "Create your account" : "Welcome back!";
  formSubtitle.textContent = isRegister
    ? "Join us and keep your account secure."
    : "Login to continue to your account.";

  submitBtn.textContent = isRegister ? "Create Account →" : "Login →";
  showMessage("");
}

loginTab.addEventListener("click", () => setMode("login"));
registerTab.addEventListener("click", () => setMode("register"));

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const data = {
    email: document.getElementById("email").value.trim(),
    password: document.getElementById("password").value
  };

  if (mode === "register") {
    data.name = document.getElementById("name").value.trim();
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Please wait...";

  try {
    const response = await fetch(`/api/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Something went wrong.");
    }

    showMessage(result.message, true);
    await loadDashboard();
  } catch (error) {
    showMessage(error.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = mode === "register"
      ? "Create Account →"
      : "Login →";
  }
});

async function loadDashboard() {
  const response = await fetch("/api/dashboard");

  if (!response.ok) return;

  const result = await response.json();

  document.getElementById("authArea").classList.add("hidden");
  document.getElementById("dashboard").classList.remove("hidden");

  document.getElementById("userName").textContent = result.user.name;
  document.getElementById("userEmail").textContent = result.user.email;
  document.getElementById("userRole").textContent = result.user.role;
}

document.getElementById("logoutBtn").addEventListener("click", async () => {
  const response = await fetch("/api/logout", { method: "POST" });

  if (response.ok) {
    document.getElementById("dashboard").classList.add("hidden");
    document.getElementById("authArea").classList.remove("hidden");
    authForm.reset();
    setMode("login");
  }
});

loadDashboard();
