
function showRegister(event) {
    event.preventDefault();

    document.getElementById("login-form").hidden = true;
    document.getElementById("register-form").hidden = false;
}

function showLogin(event) {
    event.preventDefault();

    document.getElementById("register-form").hidden = true;
    document.getElementById("login-form").hidden = false;
}

function login(event) {
    event.preventDefault();

    alert("Login interface is working! Backend integration is pending.");
}

function register(event) {
    event.preventDefault();

    alert("Registration interface is working! Backend integration is pending.");
}


function showSection(sectionId, button) {

    document.querySelectorAll(".content-section")
        .forEach(section => {
            section.hidden = true;
        });

    document.getElementById(sectionId).hidden = false;

    document.querySelectorAll(".nav-item")
        .forEach(item => {
            item.classList.remove("active");
        });

    if (button) {
        button.classList.add("active");
    }
}

function logout() {
    window.location.href = "index.html";
}


// Temporary project storage
let projects = [];

let editingProjectId = null;

// Open project form
function openProjectForm() {
    document.getElementById("project-form-container").style.display = "block";
}

// Close project form
function closeProjectForm() {
    document.getElementById("project-form-container").style.display = "none";
    document.getElementById("project-form").reset();
}

// Save new project
function saveProject(event) {
    event.preventDefault();

    const project = {
        id: Date.now(),
        name: document.getElementById("project-name").value,
        description: document.getElementById("project-description").value,
        startDate: document.getElementById("project-start-date").value,
        endDate: document.getElementById("project-end-date").value,
        status: document.getElementById("project-status").value
    };

    if (project.endDate < project.startDate) {
        alert("End date cannot be earlier than start date.");
        return;
    }

    if (editingProjectId !== null) {

    projects = projects.map(p =>
        p.id === editingProjectId
            ? { ...project, id: editingProjectId }
            : p
    );

    editingProjectId = null;

    } else {

    projects.push(project);
    }

    displayProjects();

    document.getElementById("project-form").reset();
    closeProjectForm();

    alert("Project added successfully!");
}

// Display projects
function displayProjects() {
    const tableBody = document.getElementById("projects-table-body");

    tableBody.innerHTML = "";

    projects.forEach(project => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(project.name)}</td>
            <td>${escapeHTML(project.description)}</td>
            <td>${escapeHTML(project.startDate)}</td>
            <td>${escapeHTML(project.endDate)}</td>
            <td>${escapeHTML(project.status)}</td>
            <td>
                <button class="edit-btn" onclick="editProject(${project.id})">
                Edit
                </button>

                <button class="delete-btn" onclick="deleteProject(${project.id})">
                Delete
                </button>
            </td>
        `;

        tableBody.appendChild(row);
    });
}

// Safely display user-entered text
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}




// Edit Project
function editProject(id) {
    const project = projects.find(p => p.id === id);

    if (!project) return;

    editingProjectId = id;

    document.getElementById("project-name").value = project.name;
    document.getElementById("project-description").value = project.description;
    document.getElementById("project-start-date").value = project.startDate;
    document.getElementById("project-end-date").value = project.endDate;
    document.getElementById("project-status").value = project.status;

    document.getElementById("project-form-title").textContent = "Edit Project";

    openProjectForm();
}

// Delete Project
function deleteProject(id) {
    const confirmDelete = confirm("Are you sure you want to delete this project?");

    if (!confirmDelete) return;

    projects = projects.filter(project => project.id !== id);

    displayProjects();

    alert("Project deleted successfully!");
}

// ================= TASK MANAGEMENT =================

let tasks = [];
let editingTaskId = null;

// Open Task Form
function openTaskForm() {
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
function saveTask(event) {
    event.preventDefault();

    const task = {
        id: editingTaskId !== null ? editingTaskId : Date.now(),
        title: document.getElementById("task-title").value,
        description: document.getElementById("task-description").value,
        project: document.getElementById("task-project").value,
        assignee: document.getElementById("task-assignee").value,
        dueDate: document.getElementById("task-due-date").value,
        priority: document.getElementById("task-priority").value,
        status: document.getElementById("task-status").value
    };

    if (editingTaskId !== null) {
        tasks = tasks.map(t => t.id === editingTaskId ? task : t);
        editingTaskId = null;
    } else {
        tasks.push(task);
    }

    displayTasks();
    displayMyTasks();
    document.getElementById("task-form").reset();
    document.getElementById("task-form-title").textContent = "Create New Task";
    closeTaskForm();

    alert("Task saved successfully!");
}

// Display Tasks
function displayTasks() {
    const tableBody = document.getElementById("tasks-table-body");

    tableBody.innerHTML = "";

    tasks.forEach(task => {
        const row = document.createElement("tr");

        const safe = value => String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;",
            '"': "&quot;", "'": "&#39;"
        })[char]);

        row.innerHTML = `
            <td>${safe(task.title)}</td>
            <td>${safe(task.project)}</td>
            <td>${safe(task.assignee)}</td>
            <td>${safe(task.dueDate)}</td>
            <td>${safe(task.priority)}</td>
            <td>${safe(task.status)}</td>
            <td>
                <button class="edit-btn" onclick="editTask(${task.id})">Edit</button>
                <button class="delete-btn" onclick="deleteTask(${task.id})">Delete</button>
            </td>
        `;

        tableBody.appendChild(row);
    });
}

// Edit Task
function editTask(id) {
    const task = tasks.find(t => t.id === id);

    if (!task) return;

    editingTaskId = id;

    document.getElementById("task-title").value = task.title;
    document.getElementById("task-description").value = task.description;
    document.getElementById("task-project").value = task.project;
    document.getElementById("task-assignee").value = task.assignee;
    document.getElementById("task-due-date").value = task.dueDate;
    document.getElementById("task-priority").value = task.priority;
    document.getElementById("task-status").value = task.status;

    document.getElementById("task-form-title").textContent = "Edit Task";

    openTaskForm();
}

// Delete Task
function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;

    tasks = tasks.filter(t => t.id !== id);

    displayTasks();
    displayMyTasks();

    alert("Task deleted successfully!");
}

// ================= TEAM MANAGEMENT =================

let teamMembers = [];
let editingMemberId = null;

// Open Form
function openTeamForm() {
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
function saveTeamMember(event) {
    event.preventDefault();

    const member = {
        id: editingMemberId !== null ? editingMemberId : Date.now(),
        name: document.getElementById("member-name").value,
        email: document.getElementById("member-email").value,
        role: document.getElementById("member-role").value,
        department: document.getElementById("member-department").value
    };

    if (editingMemberId !== null) {
        teamMembers = teamMembers.map(m =>
            m.id === editingMemberId ? member : m
        );

        editingMemberId = null;
    } else {
        teamMembers.push(member);
    }

    displayTeamMembers();

    document.getElementById("team-form").reset();
    document.getElementById("team-form-title").textContent = "Add Team Member";
    closeTeamForm();

    alert("Team member saved successfully!");
}

// Display Members
function displayTeamMembers() {
    const tableBody = document.getElementById("team-table-body");

    tableBody.innerHTML = "";

    teamMembers.forEach(member => {
        const row = document.createElement("tr");

        const safe = value => String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;",
            '"': "&quot;", "'": "&#39;"
        })[char]);

        row.innerHTML = `
            <td>${safe(member.name)}</td>
            <td>${safe(member.email)}</td>
            <td>${safe(member.role)}</td>
            <td>${safe(member.department)}</td>
            <td>
                <button class="edit-btn" onclick="editTeamMember(${member.id})">Edit</button>
                <button class="delete-btn" onclick="deleteTeamMember(${member.id})">Delete</button>
            </td>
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
    document.getElementById("member-role").value = member.role;
    document.getElementById("member-department").value = member.department;

    document.getElementById("team-form-title").textContent = "Edit Team Member";

    openTeamForm();
}

// Delete Member
function deleteTeamMember(id) {
    if (!confirm("Are you sure you want to delete this team member?")) return;

    teamMembers = teamMembers.filter(m => m.id !== id);

    displayTeamMembers();

    alert("Team member deleted successfully!");
}

// ================= MY TASKS =================

function displayMyTasks() {

    const tableBody = document.getElementById("my-tasks-table-body");

    if (!tableBody) return;

    tableBody.innerHTML = "";

    // Show tasks assigned to Vanshika
    const myTasks = tasks.filter(task =>
        task.assignee.trim().toLowerCase() === "vanshika"
    );

    // Update task statistics
    document.getElementById("my-total-tasks").textContent = myTasks.length;

    document.getElementById("my-pending-tasks").textContent =
        myTasks.filter(task => task.status === "Pending").length;

    document.getElementById("my-completed-tasks").textContent =
        myTasks.filter(task => task.status === "Completed").length;

    // Display assigned tasks
    myTasks.forEach(task => {

        const row = document.createElement("tr");

        const safe = value => String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

        row.innerHTML = `
            <td>${safe(task.title)}</td>
            <td>${safe(task.project)}</td>
            <td>${safe(task.dueDate)}</td>
            <td>${safe(task.priority)}</td>
            <td>${safe(task.status)}</td>
        `;

        tableBody.appendChild(row);
    });
}


function updateProfile(event) {
    event.preventDefault();

    const name = document.getElementById("profile-name").value;
    const email = document.getElementById("profile-email").value;
    const role = document.getElementById("profile-role").value;
    const department = document.getElementById("profile-department").value;

    const profile = {
        name: name,
        email: email,
        role: role,
        department: department
    };

    console.log("Updated Profile:", profile);

    alert("Profile updated successfully!");
}

// ================= DASHBOARD =================

function updateDashboard() {
    const activeProjects = projects.filter(
    p => String(p.status).trim().toLowerCase() === "in progress"
);

    const completedTasks = tasks.filter(
        t => t.status.toLowerCase() === "completed"
    );

    const pendingTasks = tasks.filter(
        t => t.status.toLowerCase() === "pending"
    );

    document.getElementById("dashboard-project-count").textContent =
        activeProjects.length;

    document.getElementById("dashboard-task-count").textContent =
        tasks.length;

    document.getElementById("dashboard-pending-count").textContent =
        pendingTasks.length;

    document.getElementById("dashboard-completed-count").textContent =
        completedTasks.length;

    const tableBody = document.getElementById("dashboard-projects-body");

    if (!tableBody) return;

    tableBody.innerHTML = "";

    if (projects.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="4">Your recent projects will appear here.</td>
            </tr>
        `;
        return;
    }

    projects.slice(-5).reverse().forEach(project => {
        const projectTasks = tasks.filter(
            task => task.project === project.name
        );

        const completed = projectTasks.filter(
            task => task.status.toLowerCase() === "completed"
        ).length;

        const progress = projectTasks.length
            ? Math.round((completed / projectTasks.length) * 100)
            : 0;

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(project.name)}</td>
            <td>${progress}%</td>
            <td>${escapeHTML(project.status)}</td>
            <td>${escapeHTML(project.endDate)}</td>
        `;

        tableBody.appendChild(row);
    });
}

// Refresh dashboard whenever projects or tasks change
const originalDisplayProjects = displayProjects;
displayProjects = function () {
    originalDisplayProjects();
    updateDashboard();
};

const originalDisplayTasks = displayTasks;
displayTasks = function () {
    originalDisplayTasks();
    updateDashboard();
};

// Initial dashboard update
updateDashboard();

// ================= KANBAN BOARD =================

function displayKanbanBoard() {

    const todoContainer = document.getElementById("todo-tasks");
    const progressContainer = document.getElementById("progress-tasks");
    const doneContainer = document.getElementById("done-tasks");

    if (!todoContainer || !progressContainer || !doneContainer) {
        return;
    }

    todoContainer.innerHTML = "";
    progressContainer.innerHTML = "";
    doneContainer.innerHTML = "";

    let todoCount = 0;
    let progressCount = 0;
    let doneCount = 0;

    tasks.forEach(task => {

        const status = String(task.status).trim().toLowerCase();

        const card = document.createElement("div");
        card.className = "kanban-task-card";

        card.innerHTML = `
            <div class="kanban-card-top">
                <span class="priority-badge ${String(task.priority).toLowerCase()}">
                    ${escapeHTML(task.priority)}
                </span>
            </div>

            <h4>${escapeHTML(task.title)}</h4>

            <p>${escapeHTML(task.description)}</p>

            <div class="kanban-card-details">
                <span>📁 ${escapeHTML(task.project)}</span>
                <span>👤 ${escapeHTML(task.assignee)}</span>
                <span>📅 ${escapeHTML(task.dueDate)}</span>
            </div>

            <div class="kanban-card-actions">
                <select onchange="changeTaskStatus(${task.id}, this.value)">
                    <option value="Pending" ${status === "pending" ? "selected" : ""}>To Do</option>
                    <option value="In Progress" ${status === "in progress" ? "selected" : ""}>In Progress</option>
                    <option value="Completed" ${status === "completed" ? "selected" : ""}>Done</option>
                </select>

                <button class="edit-btn" onclick="editTask(${task.id})">Edit</button>
                <button class="delete-btn" onclick="deleteTask(${task.id})">Delete</button>
            </div>
        `;

        if (status === "pending") {
            todoContainer.appendChild(card);
            todoCount++;
        } else if (status === "in progress") {
            progressContainer.appendChild(card);
            progressCount++;
        } else if (status === "completed") {
            doneContainer.appendChild(card);
            doneCount++;
        }
    });

    document.getElementById("todo-count").textContent = todoCount;
    document.getElementById("progress-count").textContent = progressCount;
    document.getElementById("done-count").textContent = doneCount;

    if (todoCount === 0) {
        todoContainer.innerHTML = "<p class='empty-kanban'>No tasks yet</p>";
    }

    if (progressCount === 0) {
        progressContainer.innerHTML = "<p class='empty-kanban'>No tasks yet</p>";
    }

    if (doneCount === 0) {
        doneContainer.innerHTML = "<p class='empty-kanban'>No tasks yet</p>";
    }
}

// Change task status from Kanban board
function changeTaskStatus(id, newStatus) {

    tasks = tasks.map(task =>
        task.id === id
            ? { ...task, status: newStatus }
            : task
    );

    displayTasks();
    displayMyTasks();
    updateDashboard();
    displayKanbanBoard();
}

// Refresh Kanban after task operations
const previousDisplayTasks = displayTasks;

displayTasks = function () {
    previousDisplayTasks();
    displayKanbanBoard();
};

// Initial Kanban display
displayKanbanBoard();

// ================= FORGOT PASSWORD =================

function showForgotPassword(event) {
    event.preventDefault();

    document.getElementById("login-form").hidden = true;
    document.getElementById("register-form").hidden = true;

    document.getElementById("forgot-password-form").hidden = false;
}

function resetPassword(event) {
    event.preventDefault();

    const email = document.getElementById("forgot-email").value;

    document.getElementById("reset-message").textContent =
        "If an account exists with " + email +
        ", password reset instructions will be sent.";

    document.getElementById("forgot-email").value = "";
}
