
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const app = express();
const DB_FILE = path.join(__dirname, "employees.json");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || "employee-management-local-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 1000
  }
}));

app.use(express.static(path.join(__dirname, "public")));

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    admins: [],
    employees: []
  }, null, 2));
}

function readDB() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function saveDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// Create default admin account once.
async function initializeAdmin() {
  const db = readDB();

  if (db.admins.length === 0) {
    const password = await bcrypt.hash("Admin@123", 12);

    db.admins.push({
      id: "admin-1",
      email: "admin@employee.com",
      password
    });

    saveDB(db);
  }
}

function requireAdmin(req, res, next) {
  if (!req.session.adminId) {
    return res.status(401).json({ message: "Admin login required." });
  }
  next();
}

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Enter email and password." });
    }

    const db = readDB();
    const admin = db.admins.find(
      a => a.email === email.trim().toLowerCase()
    );

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ message: "Invalid admin credentials." });
    }

    req.session.regenerate(err => {
      if (err) {
        return res.status(500).json({ message: "Session creation failed." });
      }

      req.session.adminId = admin.id;
      res.json({ message: "Login successful!" });
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed." });
  }
});

app.get("/api/me", requireAdmin, (req, res) => {
  res.json({ admin: true });
});

app.post("/api/logout", requireAdmin, (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ message: "Logout failed." });
    }

    res.clearCookie("connect.sid");
    res.json({ message: "Logged out successfully." });
  });
});

// Get all employees
app.get("/api/employees", requireAdmin, (req, res) => {
  const db = readDB();
  res.json(db.employees);
});

// Add employee
app.post("/api/employees", requireAdmin, (req, res) => {
  const { name, email, phone, department, position, salary, joiningDate } = req.body;

  if (!name || !email || !phone || !department || !position || !salary || !joiningDate) {
    return res.status(400).json({ message: "Please fill all employee fields." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: "Enter a valid email." });
  }

  if (!/^[0-9+\-\s]{7,15}$/.test(phone)) {
    return res.status(400).json({ message: "Enter a valid phone number." });
  }

  if (!Number.isFinite(Number(salary)) || Number(salary) <= 0) {
    return res.status(400).json({ message: "Salary must be greater than zero." });
  }

  const db = readDB();
  const normalizedEmail = email.trim().toLowerCase();

  if (db.employees.some(e => e.email === normalizedEmail)) {
    return res.status(409).json({ message: "Employee email already exists." });
  }

  const employee = {
    id: Date.now().toString(),
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    department,
    position: position.trim(),
    salary: Number(salary),
    joiningDate
  };

  db.employees.push(employee);
  saveDB(db);

  res.status(201).json({
    message: "Employee added successfully!",
    employee
  });
});

// Update employee
app.put("/api/employees/:id", requireAdmin, (req, res) => {
  const db = readDB();
  const index = db.employees.findIndex(e => e.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ message: "Employee not found." });
  }

  const { name, email, phone, department, position, salary, joiningDate } = req.body;

  if (!name || !email || !phone || !department || !position || !salary || !joiningDate) {
    return res.status(400).json({ message: "Please fill all employee fields." });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: "Enter a valid email." });
  }

  if (!/^[0-9+\-\s]{7,15}$/.test(phone)) {
    return res.status(400).json({ message: "Enter a valid phone number." });
  }

  if (!Number.isFinite(Number(salary)) || Number(salary) <= 0) {
    return res.status(400).json({ message: "Salary must be greater than zero." });
  }

  const duplicate = db.employees.some(
    (e, i) => i !== index && e.email === normalizedEmail
  );

  if (duplicate) {
    return res.status(409).json({ message: "Another employee uses this email." });
  }

  db.employees[index] = {
    id: req.params.id,
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    department,
    position: position.trim(),
    salary: Number(salary),
    joiningDate
  };

  saveDB(db);
  res.json({ message: "Employee updated successfully!" });
});

// Delete employee
app.delete("/api/employees/:id", requireAdmin, (req, res) => {
  const db = readDB();
  const oldLength = db.employees.length;

  db.employees = db.employees.filter(e => e.id !== req.params.id);

  if (db.employees.length === oldLength) {
    return res.status(404).json({ message: "Employee not found." });
  }

  saveDB(db);
  res.json({ message: "Employee deleted successfully!" });
});

const PORT = 3002;

initializeAdmin().then(() => {
  app.listen(PORT, () => {
    console.log(`Task-02 running at http://localhost:${PORT}`);
    console.log("Admin email: admin@employee.com");
    console.log("Admin password: Admin@123");
  });
}).catch(error => {
  console.error("Could not initialize admin:", error);
});
