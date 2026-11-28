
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
