# TaskFlow - Project & Task Management System

![Python](https://img.shields.io/badge/Python-3.10%2B-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688)
![SQLite](https://img.shields.io/badge/SQLite-database-003B57)
![JavaScript](https://img.shields.io/badge/Frontend-HTML%20%7C%20CSS%20%7C%20JavaScript-f7df1e)

TaskFlow is a web application for managing projects, tasks and team members. An **Admin** creates projects and tasks and assigns them to the team, and each **Member** tracks and updates the tasks assigned to them.

The backend (FastAPI + SQLite) also serves the frontend (plain HTML, CSS and JavaScript), so the whole app runs with **one command** and deploys as a **single service**.

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [How to Use](#how-to-use)
- [Roles and Permissions](#roles-and-permissions)
- [API Reference](#api-reference)
- [Database](#database)
- [Deploy on Render](#deploy-on-render)
- [Security Notes](#security-notes)
- [Known Limitations](#known-limitations)
- [Future Improvements](#future-improvements)

## Features

- **Authentication:** sign up, sign in, sign out, with bcrypt-hashed passwords and token based sessions
- **Roles:** Admin and Member, enforced on the server
- **Projects:** create, edit, delete and view projects with start date, end date, status and an automatic progress percentage
- **Tasks:** create, edit, delete and assign tasks with description, priority (Low / Medium / High), due date and status (Pending / In Progress / Completed)
- **List view and Board view:** the task list, or a three-column board where a task moves between columns when its status changes
- **Filters:** filter tasks by project, status and assigned member
- **Overdue tracking:** late tasks get a red "Overdue" label and are listed on the dashboard
- **Dashboard:** totals, recent projects with progress, overdue tasks
- **Team management:** add, edit, delete and view team members and the tasks assigned to them
- **My Tasks:** a personal page with the tasks assigned to you, where you can update their status
- **Profile:** edit your own details
- **Responsive layout** that also works on small screens

## Screenshots

**Login**

![Login page](src/project_task_management_system/docs/screenshots/login.png)

**Dashboard**

![Dashboard](src/project_task_management_system/docs/screenshots/dashboard.png)

**Projects**

![Projects](src/project_task_management_system/docs/screenshots/projects.png)

**Project details** (progress and tasks of one project)

![Project details](src/project_task_management_system/docs/screenshots/project-details.png)

**Task list**

![Task list](src/project_task_management_system/docs/screenshots/task-list.png)

**Task board**

![Task board](src/project_task_management_system/docs/screenshots/task-board.png)

**Team members**

![Team members](src/project_task_management_system/docs/screenshots/team.png)

**My tasks** (Member view)

![My tasks](src/project_task_management_system/docs/screenshots/my-tasks.png)
## Tech Stack

| Part | Technology |
|---|---|
| Backend | Python, FastAPI, Uvicorn |
| Database | SQLite (`sqlite3` from the Python standard library) |
| Passwords and tokens | bcrypt, base64 |
| Frontend | HTML, CSS, JavaScript (no framework) |
| Hosting | Render |

## Project Structure

```
Project-Task-Management-System/
├── backend/
│   ├── main.py            # all API endpoints, and serves the frontend
│   └── schemas.py         # SQLite tables and database setup
├── frontend/
│   ├── index.html         # login and sign up page
│   ├── app.html           # the application (all pages)
│   ├── app.js             # talks to the API and draws the pages
│   └── style.css
├── src/
│   └── project_task_management_system/
│       └── docs/
│           └── screenshots/   # images used in this README
├── pyproject.toml
├── uv.lock
├── requirements.txt
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.10 or newer
- Git

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/Project-Task-Management-System.git
cd Project-Task-Management-System

# 2. Create and activate a virtual environment
python -m venv .venv

#    Windows
.venv\Scripts\activate
#    macOS / Linux
source .venv/bin/activate

# 3. Install the dependencies
pip install -r requirements.txt
```

### Run

```bash
python backend/main.py
```

Open **http://localhost:8000** in your browser.

- The app: http://localhost:8000
- Interactive API documentation (Swagger): http://localhost:8000/docs

> Use `localhost` or `127.0.0.1`. Browsers cannot open `0.0.0.0`.

**Using uv instead of pip:** run `uv add fastapi uvicorn bcrypt` once, then start the app with `uv run python backend/main.py`.

### Environment variables (optional)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8000` | Port of the server. Render sets this automatically. |
| `DB_PATH` | `backend/task.db` | Location of the SQLite database file. |

The database file is created automatically on the first start. If you change the tables in `backend/schemas.py`, stop the server and delete `backend/task.db` so it is created again with the new tables.

## How to Use

1. Open the app and click **Sign Up**. **The first account that signs up becomes the Admin**, and every account after that is a Member.
2. Sign in as the Admin.
3. Go to **Team Members** and add your team. Each member gets an email and a password to sign in with.
4. Go to **Projects** and create a project.
5. Go to **Task Board**, create tasks, and assign them to team members.
6. Members sign in with their own account, open **My Tasks** (or the board) and update the status of their tasks as they work.

## Roles and Permissions

| Action | Admin | Member |
|---|:---:|:---:|
| View projects, tasks and team members | Yes | Yes |
| Create, edit and delete projects | Yes | No |
| Create, edit and delete tasks | Yes | No |
| Assign tasks to members | Yes | No |
| Change the status of a task | Any task | Only own tasks |
| Add, edit and delete team members | Yes | No |
| Edit own profile | Yes | Yes |

The buttons a Member is not allowed to use are hidden in the interface, and the server also refuses those requests.

## API Reference

All endpoints except sign up, sign in and `/health` need the header `Authorization: Bearer <token>`. The token is returned by `POST /auth/login`.

| Method | Endpoint | Who | Description |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Create an account |
| POST | `/auth/login` | Public | Sign in, returns the token |
| GET | `/auth/me` | Logged in | Current user |
| POST | `/auth/logout` | Logged in | Sign out |
| GET | `/users` | Logged in | List users |
| GET | `/users/{id}` | Logged in | One user |
| PUT | `/users/{id}` | Self or Admin | Update a user (only an Admin can change the role) |
| DELETE | `/users/{id}` | Admin | Delete a user |
| GET | `/projects` | Logged in | List projects with progress |
| GET | `/projects/{id}` | Logged in | One project with its tasks |
| POST | `/projects` | Admin | Create a project |
| PUT | `/projects/{id}` | Admin | Update a project |
| DELETE | `/projects/{id}` | Admin | Delete a project and its tasks |
| GET | `/tasks` | Logged in | List tasks. Filters: `project_id`, `status`, `assigned_to` |
| GET | `/tasks/{id}` | Logged in | One task |
| POST | `/tasks` | Admin | Create a task |
| PUT | `/tasks/{id}` | Admin | Update a task |
| DELETE | `/tasks/{id}` | Admin | Delete a task |
| PUT | `/tasks/{id}/assign` | Admin | Assign a task to a user |
| PUT | `/tasks/{id}/status` | Admin or the assigned user | Change the status |
| GET | `/dashboard/admin` | Admin | Totals for the whole system |
| GET | `/dashboard/member` | Logged in | Tasks assigned to the current user |
| GET | `/dashboard/projects/{id}/progress` | Logged in | Progress of one project |

Example:

```bash
# sign in
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "password": "yourpassword"}'

# use the token
curl "http://localhost:8000/tasks?status=Pending" \
  -H "Authorization: Bearer <token>"
```

## Database

SQLite, with four tables:

| Table | Main columns |
|---|---|
| `user` | id, name, email, password (hashed), role, job_role, department |
| `project` | id, name, description, start_date, end_date, status, created_by |
| `task` | id, title, description, status, priority, due_date, project_id, assigned_to |
| `session` | token, user_id |

## Security Notes

- Passwords are hashed with bcrypt and are never stored as plain text.
- Every database query uses parameters, which protects against SQL injection.
- Text entered by users is escaped before it is shown, which protects against XSS.
- Permissions are checked on the server for every request. Hiding buttons in the interface is only for convenience.

## Known Limitations

- Anyone who can reach the site can sign up, and gets a Member account.
- Sessions do not expire. A token stays valid until the user signs out.
- There is no "forgot password" feature.
- SQLite is fine for a small team and for demos, but it is not meant for heavy traffic.

## Future Improvements

- Comments on tasks
- Notifications when a task is assigned or due soon
- Drag and drop on the task board
- File attachments
- Charts and reports
- Password reset by email