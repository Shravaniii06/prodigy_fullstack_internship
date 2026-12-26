
const loginPage = document.getElementById("loginPage");
const appPage = document.getElementById("appPage");
const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const employeeModal = document.getElementById("employeeModal");
const employeeForm = document.getElementById("employeeForm");
const employeeTable = document.getElementById("employeeTable");

let employees = [];
let editingId = null;

document.getElementById("todayDate").textContent =
  new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

function showMessage(element, message, success = false) {
  element.textContent = message;
  element.style.color = success ? "#159653" : "#d34444";
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Something went wrong.");
  }

  return result;
}

// Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.getElementById("loginEmail").value,
        password: document.getElementById("loginPassword").value
      })
    });

    await showDashboard();
  } catch (error) {
    showMessage(loginMessage, error.message);
  }
});

// Check existing admin session
async function checkSession() {
  try {
    await api("/api/me");
    await showDashboard();
  } catch {
    loginPage.classList.remove("hidden");
    appPage.classList.add("hidden");
  }
}

// Dashboard
async function showDashboard() {
  loginPage.classList.add("hidden");
  appPage.classList.remove("hidden");
  await loadEmployees();
}

// Load employees
async function loadEmployees() {
  try {
    employees = await api("/api/employees");
    renderEmployees();
    updateStats();
  } catch (error) {
    showMessage(document.getElementById("appMessage"), error.message);
  }
}

// Statistics
function updateStats() {
  const departments = new Set(employees.map(e => e.department));

  const totalSalary = employees.reduce(
    (sum, e) => sum + Number(e.salary), 0
  );

  const average = employees.length
    ? totalSalary / employees.length
    : 0;

  document.getElementById("totalEmployees").textContent =
    employees.length;

  document.getElementById("totalDepartments").textContent =
    departments.size;

  document.getElementById("averageSalary").textContent =
    "₹" + Math.round(average).toLocaleString("en-IN");
}

// Render table safely
function renderEmployees() {
  const search = document.getElementById("searchInput")
    .value.toLowerCase().trim();

  const department = document.getElementById("departmentFilter").value;

  const filtered = employees.filter(employee => {
    const matchesSearch = [
      employee.name,
      employee.email,
      employee.position,
      employee.department
    ].some(value => value.toLowerCase().includes(search));

    const matchesDepartment =
      !department || employee.department === department;

    return matchesSearch && matchesDepartment;
  });

  employeeTable.replaceChildren();

  document.getElementById("emptyState")
    .classList.toggle("hidden", filtered.length > 0);

  filtered.forEach(employee => {
    const tr = document.createElement("tr");

    const employeeCell = document.createElement("td");

    const name = document.createElement("div");
    name.className = "employee-name";
    name.textContent = employee.name;

    const email = document.createElement("div");
    email.className = "employee-email";
    email.textContent = employee.email;

    employeeCell.append(name, email);

    const departmentCell = document.createElement("td");
    const tag = document.createElement("span");
    tag.className = "department-tag";
    tag.textContent = employee.department;
    departmentCell.appendChild(tag);

    const positionCell = document.createElement("td");
    positionCell.textContent = employee.position;

    const phoneCell = document.createElement("td");
    phoneCell.textContent = employee.phone;

    const salaryCell = document.createElement("td");
    salaryCell.textContent =
      "₹" + Number(employee.salary).toLocaleString("en-IN");

    const actionsCell = document.createElement("td");

    const editBtn = document.createElement("button");
    editBtn.className = "action-btn";
    editBtn.textContent = "Edit";
    editBtn.dataset.action = "edit";
    editBtn.dataset.id = employee.id;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "action-btn delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.dataset.action = "delete";
    deleteBtn.dataset.id = employee.id;

    actionsCell.append(editBtn, deleteBtn);

    tr.append(
      employeeCell,
      departmentCell,
      positionCell,
      phoneCell,
      salaryCell,
      actionsCell
    );

    employeeTable.appendChild(tr);
  });
}

// Search and department filter
document.getElementById("searchInput")
  .addEventListener("input", renderEmployees);

document.getElementById("departmentFilter")
  .addEventListener("change", renderEmployees);

// Open add modal
document.getElementById("addBtn").addEventListener("click", () => {
  editingId = null;
  employeeForm.reset();

  document.getElementById("employeeId").value = "";
  document.getElementById("modalTitle").textContent = "Add New Employee";
  document.getElementById("saveBtn").textContent = "Save Employee";

  showMessage(document.getElementById("formMessage"), "");
  employeeModal.classList.remove("hidden");
});

// Close modal
function closeModal() {
  employeeModal.classList.add("hidden");
}

document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelBtn").addEventListener("click", closeModal);

// Add or update employee
employeeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const employee = {
    name: document.getElementById("empName").value.trim(),
    email: document.getElementById("empEmail").value.trim(),
    phone: document.getElementById("empPhone").value.trim(),
    department: document.getElementById("empDepartment").value,
    position: document.getElementById("empPosition").value.trim(),
    salary: Number(document.getElementById("empSalary").value),
    joiningDate: document.getElementById("empJoiningDate").value
  };

  const saveBtn = document.getElementById("saveBtn");
  saveBtn.disabled = true;

  try {
    if (editingId) {
      await api(`/api/employees/${editingId}`, {
        method: "PUT",
        body: JSON.stringify(employee)
      });

      showMessage(
        document.getElementById("appMessage"),
        "Employee updated successfully!",
        true
      );
    } else {
      await api("/api/employees", {
        method: "POST",
        body: JSON.stringify(employee)
      });

      showMessage(
        document.getElementById("appMessage"),
        "Employee added successfully!",
        true
      );
    }

    closeModal();
    await loadEmployees();
  } catch (error) {
    showMessage(document.getElementById("formMessage"), error.message);
  } finally {
    saveBtn.disabled = false;
  }
});

// Edit and delete buttons
employeeTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const employee = employees.find(e => e.id === id);

  if (!employee) return;

  if (button.dataset.action === "edit") {
    editingId = id;

    document.getElementById("empName").value = employee.name;
    document.getElementById("empEmail").value = employee.email;
    document.getElementById("empPhone").value = employee.phone;
    document.getElementById("empDepartment").value = employee.department;
    document.getElementById("empPosition").value = employee.position;
    document.getElementById("empSalary").value = employee.salary;
    document.getElementById("empJoiningDate").value = employee.joiningDate;

    document.getElementById("modalTitle").textContent = "Edit Employee";
    document.getElementById("saveBtn").textContent = "Update Employee";

    showMessage(document.getElementById("formMessage"), "");
    employeeModal.classList.remove("hidden");
  }

  if (button.dataset.action === "delete") {
    const confirmed = confirm(
      `Are you sure you want to delete ${employee.name}?`
    );

    if (!confirmed) return;

    try {
      const result = await api(`/api/employees/${id}`, {
        method: "DELETE"
      });

      showMessage(
        document.getElementById("appMessage"),
        result.message,
        true
      );

      await loadEmployees();
    } catch (error) {
      showMessage(document.getElementById("appMessage"), error.message);
    }
  }
});

// Logout
document.getElementById("logoutBtn").addEventListener("click", async () => {
  try {
    await api("/api/logout", { method: "POST" });

    appPage.classList.add("hidden");
    loginPage.classList.remove("hidden");
    loginForm.reset();

    showMessage(loginMessage, "");
  } catch (error) {
    alert(error.message);
  }
});

checkSession();
