const API = "";


// ================= HELPER FUNCTIONS =================

// Talk to the backend. It adds the login token automatically.
async function api(method, path, body) {
    const headers = { "Content-Type": "application/json" };

    const token = localStorage.getItem("token");
    if (token) {
        headers["Authorization"] = "Bearer " + token;
    }

    let response;
    try {
        response = await fetch(API + path, {
            method: method,
            headers: headers,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (error) {
        throw new Error("Cannot connect to the server. Is the backend running?");
    }

    const data = await response.json();

    if (!response.ok) {
        // token is wrong or expired -> go back to the login page
        if (response.status === 401 && path !== "/auth/login" && path !== "/auth/google") {
            localStorage.clear();
            window.location.href = "index.html";
        }
        throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong");
    }

    return data;
}

// Safely display user-entered text
function escapeHTML(value) {
    if (value === null || value === undefined) return "";

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Logged in user is saved in the browser after login
function getUser() {
    return JSON.parse(localStorage.getItem("user"));
}

function isAdmin() {
    const user = getUser();
    return user !== null && user.role === "Admin";
}

// title shown at the top of each page
const PAGE_TITLES = {
    "dashboard": "Dashboard",
    "projects": "My Projects",
    "team-projects": "Team Projects",
    "tasks": "Kanban Board",
    "team": "Team Members",
    "my-tasks": "My Tasks",
    "profile": "Profile & Settings"
};

// today's date as YYYY-MM-DD (same format as the due dates)
function today() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
}

// a task is overdue when its due date is over and it is not completed
function isOverdue(task) {
    return Boolean(task.due_date) && task.due_date < today() && task.status !== "Completed";
}

function overdueTag(task) {
    return isOverdue(task) ? ' <span class="overdue-tag">Overdue</span>' : "";
}

// colour of the status label
function statusClass(status) {
    if (status === "Completed") return "completed";
    if (status === "In Progress") return "progress";
    return "pending";
}


// ================= LOGIN / REGISTER (index.html) =================

function showForm(id) {
    ["login-form", "register-form", "forgot-password-form"].forEach(f => {
        document.getElementById(f).hidden = (f !== id);
    });
}

function showRegister(event) { event.preventDefault(); showForm("register-form"); }
function showLogin(event) { event.preventDefault(); showForm("login-form"); }
function showForgotPassword(event) { event.preventDefault(); showForm("forgot-password-form"); }

async function resetPassword(event) {
    event.preventDefault();
    try {
        await api("POST", "/auth/forgot-password", {
            email: document.getElementById("forgot-email").value
        });
    } catch (error) {
        // same message either way, so nobody can tell which emails exist
    }
    document.getElementById("reset-message").textContent =
        "If this email is registered, a reset link has been sent.";
}

async function login(event) {
    event.preventDefault();

    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    try {
        const data = await api("POST", "/auth/login", { email: email, password: password });

        // remember the token and the user
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        window.location.href = "app.html";
    } catch (error) {
        alert(error.message);
    }
}

async function register(event) {
    event.preventDefault();

    const name = document.getElementById("reg-name").value;
    const email = document.getElementById("reg-email").value;
    const password = document.getElementById("reg-password").value;

    try {
        const data = await api("POST", "/auth/register", {
            name: name,
            email: email,
            password: password
        });

        alert("Account created! Your role is: " + data.role + ". Please login now.");
        showLogin(event);
    } catch (error) {
        alert(error.message);
    }
}


// ---------- Google sign-in ----------

async function setupGoogle() {
    const box = document.getElementById("google-button");
    if (box === null) return;   // not on the login page

    try {
        const config = await api("GET", "/config");
        if (!config.google_client_id) return;   // server has no Client ID, so no button

        google.accounts.id.initialize({
            client_id: config.google_client_id,
            callback: handleGoogleLogin
        });
        google.accounts.id.renderButton(box, { theme: "outline", size: "large", width: 280 });
    } catch (error) {
        console.error("Google sign-in could not start:", error);
    }
}

async function handleGoogleLogin(response) {
    // response.credential is the signed token Google gave us; the server checks it
    try {
        const data = await api("POST", "/auth/google", { credential: response.credential });

        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));

        window.location.href = "app.html";
    } catch (error) {
        alert(error.message);
    }
}


// ================= DASHBOARD PAGE (app.html) =================

window.onload = function () {
    if (document.getElementById("projects-table-body") === null) return;

    startApp();
};

async function startApp() {
    // not logged in -> go to login page
    if (!localStorage.getItem("token")) {
        window.location.href = "index.html";
        return;
    }

    try {
        // ask the backend who we are (also checks the token)
        const me = await api("GET", "/auth/me");
        localStorage.setItem("user", JSON.stringify(me));
    } catch (error) {
        return;
    }

    const user = getUser();

    // name in the top right corner
    document.getElementById("user-avatar").textContent = user.name.charAt(0).toUpperCase();
    document.getElementById("user-name").textContent = user.name;
    document.getElementById("user-role").textContent =
        user.role === "Admin" ? "Administrator" : "Member";

    // members cannot create or manage things
    if (!isAdmin()) {
        document.querySelectorAll(".admin-only").forEach(item => {
            item.style.display = "none";
        });
    }

    fillProfileForm();
    setupBoardDrop();

    showSection("dashboard", document.querySelector(".nav-item"));

    await refreshAll();
}

// load everything from the backend again
async function refreshAll() {
    try {
        await loadProjects();
        await loadTeam();
        fillFilterDropdowns();
        await loadTasks();
        await loadMyTasks();
        await updateDashboard();
    } catch (error) {
        alert(error.message);
    }
}

function showSection(sectionId, button) {

    closeDetails();

    document.getElementById("page-title").textContent = PAGE_TITLES[sectionId];

    document.querySelectorAll(".content-section")
        .forEach(section => {
            section.hidden = true;
        });

    document.getElementById(sectionId).hidden = false;

    document.querySelectorAll(".nav-item")
        .forEach(item => {
            item.classList.remove("active");
        });

    // if no button was given, find the sidebar button of this section
    if (!button) {
        button = document.querySelector(".nav-item[onclick*=\"'" + sectionId + "'\"]");
    }

    if (button) {
        button.classList.add("active");
    }
}

async function logout() {
    try {
        await api("POST", "/auth/logout");
    } catch (error) {
        // ignore, we are leaving anyway
    }

    localStorage.clear();
    window.location.href = "index.html";
}

// numbers and recent projects on the dashboard
async function updateDashboard() {
    const user = getUser();

    // admin sees everything, a member sees their own tasks
    const mine = isAdmin() ? tasks : tasks.filter(t => t.assigned_to === user.id);

    const done = mine.filter(t => t.status === "Completed").length;
    const inProgress = mine.filter(t => t.status === "In Progress").length;
    const pending = mine.filter(t => t.status === "Pending").length;
    const overdue = mine.filter(t => isOverdue(t));

    document.getElementById("dash-projects").textContent = projects.length;
    document.getElementById("dash-tasks").textContent = mine.length;
    document.getElementById("dash-completed").textContent = done;
    document.getElementById("dash-overdue").textContent = overdue.length;

    const hour = new Date().getHours();
    const hello = hour < 12 ? "Good Morning" : hour < 18 ? "Good Afternoon" : "Good Evening";
    document.getElementById("greeting").textContent = hello + ", " + user.name.split(" ")[0] + "!";

    // donut chart
    const total = mine.length;
    const a = total ? done * 100 / total : 0;
    const b = total ? a + inProgress * 100 / total : 0;
    document.getElementById("donut").style.background =
        "conic-gradient(#10b981 0 " + a + "%, #3b82f6 " + a + "% " + b + "%, #e5e7eb " + b + "% 100%)";
    document.getElementById("donut-percent").textContent = Math.round(a) + "%";
    document.getElementById("legend-done").textContent = done;
    document.getElementById("legend-progress").textContent = inProgress;
    document.getElementById("legend-pending").textContent = pending;

    // last 3 projects, newest first
    const recent = document.getElementById("recent-projects-list");
    recent.innerHTML = projects.slice(-3).reverse().map(p => `
        <li><div><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.status)}</small></div>
            <div class="bar"><i style="width:${p.progress}%"></i></div><b>${p.progress}%</b></li>
    `).join("") || '<li class="empty-note">No projects yet</li>';

    // next deadlines (not completed, not late)
    const upcoming = mine
        .filter(t => t.status !== "Completed" && t.due_date && t.due_date >= today())
        .sort((x, y) => x.due_date.localeCompare(y.due_date))
        .slice(0, 4);
    document.getElementById("upcoming-list").innerHTML = upcoming.map(t => `
        <li><div><strong>${escapeHTML(t.title)}</strong><small>${escapeHTML(t.project_name)}</small></div>
            <b>${escapeHTML(t.due_date)}</b></li>
    `).join("") || '<li class="empty-note">No upcoming deadlines</li>';

    // late tasks
    const overdueBody = document.getElementById("overdue-tasks-body");
    overdueBody.innerHTML = overdue.map(task => `
        <tr>
            <td>${escapeHTML(task.title)}</td>
            <td>${escapeHTML(task.project_name)}</td>
            <td>${escapeHTML(task.assignee_name) || "Unassigned"}</td>
            <td>${escapeHTML(task.due_date)}${overdueTag(task)}</td>
            <td><span class="status ${statusClass(task.status)}">${escapeHTML(task.status)}</span></td>
        </tr>
    `).join("") || '<tr><td colspan="5">No overdue tasks</td></tr>';
}


// ================= PROJECT MANAGEMENT =================

let projects = [];

let editingProjectId = null;

async function loadProjects() {
    projects = await api("GET", "/projects");
    displayProjects();
}

// Open project form (for a new project)
function openProjectForm() {
    editingProjectId = null;
    document.getElementById("project-form").reset();
    document.getElementById("project-form-title").textContent = "Create New Project";
    document.getElementById("project-form-container").style.display = "block";
}

// Close project form
function closeProjectForm() {
    document.getElementById("project-form-container").style.display = "none";
    document.getElementById("project-form").reset();
    editingProjectId = null;
    document.getElementById("project-form-title").textContent = "Create New Project";
}

// Save project (new or edited)
async function saveProject(event) {
    event.preventDefault();

    const project = {
        name: document.getElementById("project-name").value,
        description: document.getElementById("project-description").value,
        start_date: document.getElementById("project-start-date").value,
        end_date: document.getElementById("project-end-date").value,
        status: document.getElementById("project-status").value
    };

    if (project.end_date < project.start_date) {
        alert("End date cannot be earlier than start date.");
        return;
    }

    try {
        if (editingProjectId !== null) {
            await api("PUT", "/projects/" + editingProjectId, project);
        } else {
            await api("POST", "/projects", project);
        }

        closeProjectForm();
        await refreshAll();

        alert("Project saved successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// Display projects
function displayProjects() {
    const tableBody = document.getElementById("projects-table-body");

    tableBody.innerHTML = "";

    projects.forEach(project => {
        const row = document.createElement("tr");

        let buttons = `<button class="view-btn" onclick="viewProject(${project.id})">View</button>`;
        if (isAdmin()) {
            buttons += `
                <button class="edit-btn" onclick="editProject(${project.id})">Edit</button>
                <button class="delete-btn" onclick="deleteProject(${project.id})">Delete</button>
            `;
        }

        row.innerHTML = `
            <td>${escapeHTML(project.name)}</td>
            <td>${escapeHTML(project.description)}</td>
            <td>${escapeHTML(project.start_date)}</td>
            <td>${escapeHTML(project.end_date)}</td>
            <td><span class="status ${statusClass(project.status)}">${escapeHTML(project.status)}</span></td>
            <td>${project.progress}%</td>
            <td>${buttons}</td>
        `;

        tableBody.appendChild(row);
    });
}

// Edit Project
function editProject(id) {
    const project = projects.find(p => p.id === id);

    if (!project) return;

    editingProjectId = id;

    document.getElementById("project-name").value = project.name;
    document.getElementById("project-description").value = project.description || "";
    document.getElementById("project-start-date").value = project.start_date || "";
    document.getElementById("project-end-date").value = project.end_date || "";
    document.getElementById("project-status").value = project.status;

    document.getElementById("project-form-title").textContent = "Edit Project";
    document.getElementById("project-form-container").style.display = "block";
}

// Delete Project
async function deleteProject(id) {
    const confirmDelete = confirm("Are you sure you want to delete this project? Its tasks will be deleted too.");

    if (!confirmDelete) return;

    try {
        await api("DELETE", "/projects/" + id);
        await refreshAll();
        alert("Project deleted successfully!");
    } catch (error) {
        alert(error.message);
    }
}


// ================= TASK MANAGEMENT =================

let tasks = [];
let editingTaskId = null;

async function loadTasks() {
    // all tasks (used for the edit form)
    tasks = await api("GET", "/tasks");

    // the tasks that match the filters are shown in the table
    await applyTaskFilter();
}

// Fill the filter dropdowns (and keep what was selected)
function fillFilterDropdowns() {
    const projectSelect = document.getElementById("filter-project");
    const assigneeSelect = document.getElementById("filter-assignee");

    const oldProject = projectSelect.value;
    const oldAssignee = assigneeSelect.value;

    projectSelect.innerHTML = '<option value="">All projects</option>';
    projects.forEach(project => {
        projectSelect.innerHTML += `<option value="${project.id}">${escapeHTML(project.name)}</option>`;
    });

    assigneeSelect.innerHTML = '<option value="">All members</option>';
    teamMembers.forEach(member => {
        assigneeSelect.innerHTML += `<option value="${member.id}">${escapeHTML(member.name)}</option>`;
    });

    projectSelect.value = oldProject;
    assigneeSelect.value = oldAssignee;
}

// Ask the backend for the tasks that match the filters
async function applyTaskFilter() {
    const projectId = document.getElementById("filter-project").value;
    const status = document.getElementById("filter-status").value;
    const assignee = document.getElementById("filter-assignee").value;

    let path = "/tasks?";
    if (projectId) path += "project_id=" + projectId + "&";
    if (status) path += "status=" + encodeURIComponent(status) + "&";
    if (assignee) path += "assigned_to=" + assignee + "&";

    const list = await api("GET", path);
    displayTasks(list);
}

// Filter button
async function filterTasks() {
    try {
        await applyTaskFilter();
    } catch (error) {
        alert(error.message);
    }
}

// Clear button
function clearTaskFilter() {
    document.getElementById("filter-project").value = "";
    document.getElementById("filter-status").value = "";
    document.getElementById("filter-assignee").value = "";
    filterTasks();
}

// Admin changes who a task is assigned to
async function assignTask(id, userId) {
    try {
        await api("PUT", "/tasks/" + id + "/assign", { assigned_to: Number(userId) });
        await refreshAll();
    } catch (error) {
        alert(error.message);
    }
}

// Fill the project and team member dropdowns of the task form
function fillTaskDropdowns() {
    const projectSelect = document.getElementById("task-project");
    const assigneeSelect = document.getElementById("task-assignee");

    projectSelect.innerHTML = '<option value="">-- Select project --</option>';
    projects.forEach(project => {
        projectSelect.innerHTML += `<option value="${project.id}">${escapeHTML(project.name)}</option>`;
    });

    assigneeSelect.innerHTML = '<option value="">-- Select team member --</option>';
    teamMembers.forEach(member => {
        assigneeSelect.innerHTML += `<option value="${member.id}">${escapeHTML(member.name)}</option>`;
    });
}

// Open Task Form (for a new task)
function openTaskForm() {
    editingTaskId = null;
    document.getElementById("task-form").reset();
    fillTaskDropdowns();
    document.getElementById("task-form-title").textContent = "Create New Task";
    document.getElementById("task-form-container").style.display = "block";
}

// Close Task Form
function closeTaskForm() {
    document.getElementById("task-form-container").style.display = "none";
    document.getElementById("task-form").reset();
    editingTaskId = null;
    document.getElementById("task-form-title").textContent = "Create New Task";
}

// Save Task
async function saveTask(event) {
    event.preventDefault();

    const task = {
        title: document.getElementById("task-title").value,
        description: document.getElementById("task-description").value,
        project_id: Number(document.getElementById("task-project").value),
        assigned_to: Number(document.getElementById("task-assignee").value),
        due_date: document.getElementById("task-due-date").value,
        priority: document.getElementById("task-priority").value,
        status: document.getElementById("task-status").value
    };

    try {
        if (editingTaskId !== null) {
            await api("PUT", "/tasks/" + editingTaskId, task);
        } else {
            await api("POST", "/tasks", task);
        }

        closeTaskForm();
        await refreshAll();

        alert("Task saved successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// Display Tasks
function displayTasks(list) {
    const tableBody = document.getElementById("tasks-table-body");

    tableBody.innerHTML = "";

    list.forEach(task => {
        const row = document.createElement("tr");

        let buttons = `<button class="view-btn" onclick="viewTask(${task.id})">View</button>`;
        if (isAdmin()) {
            buttons += `
                <button class="edit-btn" onclick="editTask(${task.id})">Edit</button>
                <button class="delete-btn" onclick="deleteTask(${task.id})">Delete</button>
            `;
        }

        // admin can change the assigned person right in the table
        let assignee = escapeHTML(task.assignee_name);
        if (isAdmin()) {
            let options = '<option value="" disabled' + (task.assigned_to ? "" : " selected") + '>Unassigned</option>';
            teamMembers.forEach(member => {
                const selected = member.id === task.assigned_to ? " selected" : "";
                options += `<option value="${member.id}"${selected}>${escapeHTML(member.name)}</option>`;
            });
            assignee = `<select onchange="assignTask(${task.id}, this.value)">${options}</select>`;
        }

        row.innerHTML = `
            <td>${escapeHTML(task.title)}</td>
            <td>${escapeHTML(task.project_name)}</td>
            <td>${assignee}</td>
            <td>${escapeHTML(task.due_date)}${overdueTag(task)}</td>
            <td>${escapeHTML(task.priority)}</td>
            <td><span class="status ${statusClass(task.status)}">${escapeHTML(task.status)}</span></td>
            <td>${buttons}</td>
        `;

        tableBody.appendChild(row);
    });

    displayBoard(list);
}

// Edit Task
function editTask(id) {
    const task = tasks.find(t => t.id === id);

    if (!task) return;

    editingTaskId = id;

    fillTaskDropdowns();

    document.getElementById("task-title").value = task.title;
    document.getElementById("task-description").value = task.description || "";
    document.getElementById("task-project").value = task.project_id;
    document.getElementById("task-assignee").value = task.assigned_to || "";
    document.getElementById("task-due-date").value = task.due_date || "";
    document.getElementById("task-priority").value = task.priority;
    document.getElementById("task-status").value = task.status;

    document.getElementById("task-form-title").textContent = "Edit Task";
    document.getElementById("task-form-container").style.display = "block";
}

// Delete Task
async function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;

    try {
        await api("DELETE", "/tasks/" + id);
        await refreshAll();
        alert("Task deleted successfully!");
    } catch (error) {
        alert(error.message);
    }
}


// ================= TEAM MANAGEMENT =================

let teamMembers = [];
let editingMemberId = null;

async function loadTeam() {
    teamMembers = await api("GET", "/users");
    displayTeamMembers();
}

// Open Form (for a new member)
function openTeamForm() {
    editingMemberId = null;
    document.getElementById("team-form").reset();
    document.getElementById("team-form-title").textContent = "Add Team Member";
    document.getElementById("team-form-container").style.display = "block";
}

// Close Form
function closeTeamForm() {
    document.getElementById("team-form-container").style.display = "none";
    document.getElementById("team-form").reset();

    editingMemberId = null;

    document.getElementById("team-form-title").textContent = "Add Team Member";
}

// Save Member
async function saveTeamMember(event) {
    event.preventDefault();

    const member = {
        name: document.getElementById("member-name").value,
        email: document.getElementById("member-email").value,
        job_role: document.getElementById("member-role").value,
        department: document.getElementById("member-department").value
    };

    try {
        if (editingMemberId !== null) {
            await api("PUT", "/users/" + editingMemberId, member);
        } else {
            // a new member needs a password
            const password = document.getElementById("member-password").value;

            if (password.length < 6) {
                alert("Password must be at least 6 characters.");
                return;
            }

            member.password = password;
            await api("POST", "/auth/register", member);
        }

        closeTeamForm();
        await refreshAll();

        alert("Team member saved successfully!");
    } catch (error) {
        alert(error.message);
    }
}

// Display Members
function displayTeamMembers() {
    const tableBody = document.getElementById("team-table-body");

    tableBody.innerHTML = "";

    teamMembers.forEach(member => {
        const row = document.createElement("tr");

        let buttons = `<button class="view-btn" onclick="viewMember(${member.id})">View</button>`;
        if (isAdmin()) {
            buttons += `
                <button class="edit-btn" onclick="editTeamMember(${member.id})">Edit</button>
                <button class="delete-btn" onclick="deleteTeamMember(${member.id})">Delete</button>
            `;
        }

        row.innerHTML = `
            <td>${escapeHTML(member.name)}</td>
            <td>${escapeHTML(member.email)}</td>
            <td>${escapeHTML(member.job_role)}</td>
            <td>${escapeHTML(member.department)}</td>
            <td>${buttons}</td>
        `;

        tableBody.appendChild(row);
    });
}

// Edit Member
function editTeamMember(id) {
    const member = teamMembers.find(m => m.id === id);

    if (!member) return;

    editingMemberId = id;

    document.getElementById("member-name").value = member.name;
    document.getElementById("member-email").value = member.email;
    document.getElementById("member-role").value = member.job_role || "Frontend Developer";
    document.getElementById("member-department").value = member.department || "";
    document.getElementById("member-password").value = "";

    document.getElementById("team-form-title").textContent = "Edit Team Member";
    document.getElementById("team-form-container").style.display = "block";
}

// Delete Member
async function deleteTeamMember(id) {
    if (!confirm("Are you sure you want to delete this team member?")) return;

    try {
        await api("DELETE", "/users/" + id);
        await refreshAll();
        alert("Team member deleted successfully!");
    } catch (error) {
        alert(error.message);
    }
}


// ================= MY TASKS =================

async function loadMyTasks() {
    const data = await api("GET", "/dashboard/member");
    displayMyTasks(data);
}

function displayMyTasks(data) {

    const tableBody = document.getElementById("my-tasks-table-body");

    tableBody.innerHTML = "";

    // Update task statistics
    document.getElementById("my-total-tasks").textContent = data.total_my_tasks;
    document.getElementById("my-pending-tasks").textContent = data.tasks_by_status["Pending"];
    document.getElementById("my-completed-tasks").textContent = data.tasks_by_status["Completed"];

    // Display assigned tasks
    data.my_tasks.forEach(task => {

        const row = document.createElement("tr");

        // the person can change the status of their own task here
        const statusBox = `
            <select onchange="changeTaskStatus(${task.id}, this.value)">
                <option value="Pending" ${task.status === "Pending" ? "selected" : ""}>Pending</option>
                <option value="In Progress" ${task.status === "In Progress" ? "selected" : ""}>In Progress</option>
                <option value="Completed" ${task.status === "Completed" ? "selected" : ""}>Completed</option>
            </select>
        `;

        row.innerHTML = `
            <td>${escapeHTML(task.title)}</td>
            <td>${escapeHTML(task.project_name)}</td>
            <td>${escapeHTML(task.due_date)}${overdueTag(task)}</td>
            <td>${escapeHTML(task.priority)}</td>
            <td>${statusBox}</td>
        `;

        tableBody.appendChild(row);
    });
}

async function changeTaskStatus(id, newStatus) {
    try {
        await api("PUT", "/tasks/" + id + "/status", { status: newStatus });
        await refreshAll();
    } catch (error) {
        alert(error.message);
    }
}


// ================= PROFILE =================

function fillProfileForm() {
    const user = getUser();

    document.getElementById("profile-name").value = user.name;
    document.getElementById("profile-email").value = user.email;
    document.getElementById("profile-role").value = user.job_role || "";
    document.getElementById("profile-department").value = user.department || "";
}

async function updateProfile(event) {
    event.preventDefault();

    const user = getUser();

    const profile = {
        name: document.getElementById("profile-name").value,
        email: document.getElementById("profile-email").value,
        job_role: document.getElementById("profile-role").value,
        department: document.getElementById("profile-department").value
    };

    try {
        await api("PUT", "/users/" + user.id, profile);

        // save the new details in the browser and update the top right corner
        user.name = profile.name;
        user.email = profile.email;
        user.job_role = profile.job_role;
        user.department = profile.department;
        localStorage.setItem("user", JSON.stringify(user));

        document.getElementById("user-name").textContent = user.name;
        document.getElementById("user-avatar").textContent = user.name.charAt(0).toUpperCase();

        await refreshAll();

        alert("Profile updated successfully!");
    } catch (error) {
        alert(error.message);
    }
}


// ================= DETAILS BOX (View buttons) =================

function showDetails(title, html) {
    document.getElementById("details-title").textContent = title;
    document.getElementById("details-body").innerHTML = html;
    document.getElementById("details-box").style.display = "block";
    window.scrollTo(0, 0);
}

function closeDetails() {
    const box = document.getElementById("details-box");

    if (box) {
        box.style.display = "none";
    }
}

// View one project (uses /projects/{id} and /dashboard/projects/{id}/progress)
async function viewProject(id) {
    try {
        const project = await api("GET", "/projects/" + id);
        const progress = await api("GET", "/dashboard/projects/" + id + "/progress");

        let taskList = "";
        project.tasks.forEach(task => {
            taskList += `<li>${escapeHTML(task.title)} - ${escapeHTML(task.status)}
                (${escapeHTML(task.assignee_name) || "Unassigned"})</li>`;
        });
        if (taskList === "") {
            taskList = "<li>No tasks yet</li>";
        }

        showDetails("Project: " + project.name, `
            <p><b>Description:</b> ${escapeHTML(project.description)}</p>
            <p><b>Start date:</b> ${escapeHTML(project.start_date)}</p>
            <p><b>End date:</b> ${escapeHTML(project.end_date)}</p>
            <p><b>Status:</b> ${escapeHTML(project.status)}</p>
            <p><b>Progress:</b> ${progress.progress_percent}%
               (${progress.tasks_by_status["Completed"]} of ${progress.total_tasks} tasks completed)</p>
            <p><b>Pending:</b> ${progress.tasks_by_status["Pending"]},
               <b>In Progress:</b> ${progress.tasks_by_status["In Progress"]},
               <b>Completed:</b> ${progress.tasks_by_status["Completed"]}</p>
            <p><b>Tasks:</b></p>
            <ul>${taskList}</ul>
        `);
    } catch (error) {
        alert(error.message);
    }
}

// View one task (uses /tasks/{id})
async function viewTask(id) {
    try {
        const task = await api("GET", "/tasks/" + id);

        showDetails("Task: " + task.title, `
            <p><b>Description:</b> ${escapeHTML(task.description)}</p>
            <p><b>Project:</b> ${escapeHTML(task.project_name)}</p>
            <p><b>Assigned to:</b> ${escapeHTML(task.assignee_name) || "Unassigned"}</p>
            <p><b>Due date:</b> ${escapeHTML(task.due_date)}</p>
            <p><b>Priority:</b> ${escapeHTML(task.priority)}</p>
            <p><b>Status:</b> ${escapeHTML(task.status)}</p>
        `);
    } catch (error) {
        alert(error.message);
    }
}

// View one team member (uses /users/{id} and /tasks?assigned_to=)
async function viewMember(id) {
    try {
        const member = await api("GET", "/users/" + id);
        const memberTasks = await api("GET", "/tasks?assigned_to=" + id);

        let taskList = "";
        memberTasks.forEach(task => {
            taskList += `<li>${escapeHTML(task.title)} - ${escapeHTML(task.status)}</li>`;
        });
        if (taskList === "") {
            taskList = "<li>No tasks assigned</li>";
        }

        showDetails("Member: " + member.name, `
            <p><b>Email:</b> ${escapeHTML(member.email)}</p>
            <p><b>Access:</b> ${escapeHTML(member.role)}</p>
            <p><b>Role:</b> ${escapeHTML(member.job_role)}</p>
            <p><b>Department:</b> ${escapeHTML(member.department)}</p>
            <p><b>Assigned tasks:</b></p>
            <ul>${taskList}</ul>
        `);
    } catch (error) {
        alert(error.message);
    }
}

// ================= BOARD VIEW =================

// switch between the table and the board
function showTaskView(view) {
    document.getElementById("task-list-view").style.display = view === "list" ? "block" : "none";
    document.getElementById("task-board").style.display = view === "board" ? "grid" : "none";

    document.getElementById("list-view-btn").classList.toggle("active", view === "list");
    document.getElementById("board-view-btn").classList.toggle("active", view === "board");
}

// the <option> tags of a status dropdown
function statusOptions(current) {
    let html = "";

    ["Pending", "In Progress", "Completed"].forEach(status => {
        const selected = status === current ? " selected" : "";
        html += `<option value="${status}"${selected}>${status}</option>`;
    });

    return html;
}

// Put every task in the column of its status
const BOARD_COLUMNS = [
    { status: "Pending", box: "todo-tasks", count: "todo-count" },
    { status: "In Progress", box: "progress-tasks", count: "progress-count" },
    { status: "Completed", box: "done-tasks", count: "done-count" }
];

function displayBoard(list) {
    const user = getUser();

    BOARD_COLUMNS.forEach(column => {
        const box = document.getElementById(column.box);
        box.innerHTML = "";

        const columnTasks = list.filter(task => task.status === column.status);
        document.getElementById(column.count).textContent = columnTasks.length;

        if (columnTasks.length === 0) {
            box.innerHTML = '<p class="empty-note">No tasks</p>';
        }

        columnTasks.forEach(task => {
            const card = document.createElement("div");
            card.className = "task-card";

            // admin can move any task, a member only their own tasks
            const canMove = isAdmin() || task.assigned_to === user.id;
            let statusBox = "";

            if (canMove) {
                card.draggable = true;
                card.addEventListener("dragstart", e => {
                    e.dataTransfer.setData("text/plain", task.id);
                    card.classList.add("dragging");
                });
                card.addEventListener("dragend", () => card.classList.remove("dragging"));

                statusBox = `<select onchange="changeTaskStatus(${task.id}, this.value)">
                    ${statusOptions(task.status)}
                </select>`;
            }

            let adminButtons = "";
            if (isAdmin()) {
                adminButtons = `
                    <button class="edit-btn" onclick="editTask(${task.id})">Edit</button>
                    <button class="delete-btn" onclick="deleteTask(${task.id})">Delete</button>`;
            }

            card.innerHTML = `
                <h4>${escapeHTML(task.title)}</h4>
                <p>${escapeHTML(task.project_name)}</p>
                <p>Assigned to: ${escapeHTML(task.assignee_name) || "Unassigned"}</p>
                <p>Due: ${escapeHTML(task.due_date)}${overdueTag(task)}</p>
                <p><span class="priority-tag priority-${escapeHTML(task.priority)}">${escapeHTML(task.priority)}</span></p>
                ${statusBox}
                <button class="view-btn" onclick="viewTask(${task.id})">View</button>
                ${adminButtons}
            `;

            box.appendChild(card);
        });
    });
}

// dropping a card on a column saves the new status in the database
function setupBoardDrop() {
    BOARD_COLUMNS.forEach(column => {
        const area = document.getElementById(column.box).parentElement;

        area.addEventListener("dragover", e => {
            e.preventDefault();
            area.classList.add("drag-over");
        });
        area.addEventListener("dragleave", () => area.classList.remove("drag-over"));
        area.addEventListener("drop", e => {
            e.preventDefault();
            area.classList.remove("drag-over");

            const id = e.dataTransfer.getData("text/plain");
            const task = tasks.find(t => t.id == id);
            if (task && task.status === column.status) return;

            changeTaskStatus(id, column.status);
        });
    });
}
