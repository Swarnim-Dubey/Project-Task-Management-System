import os
import sqlite3
import base64
import bcrypt
from pathlib import Path
from fastapi import FastAPI, Header, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from schemas import DB_PATH, create_tables

# make the tables (only if they don't exist yet)
create_tables()

app = FastAPI()


# this lets the frontend html files talk to the backend (CORS)
@app.middleware("http")
async def allow_frontend(request, call_next):
    # the browser first sends an OPTIONS request to ask for permission
    if request.method == "OPTIONS":
        response = Response()
    else:
        response = await call_next(request)

    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
    return response


# connect to the database
# (all the endpoints below are "async def", so they all run in the same thread
#  and share this one connection safely)
conn = sqlite3.connect(DB_PATH, check_same_thread=False)
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA foreign_keys = ON")

STATUS_LIST = ["Pending", "In Progress", "Completed"]
PRIORITY_LIST = ["Low", "Medium", "High"]


# ------------------------------------------------
# helper functions
# ------------------------------------------------

def get_logged_in_user(authorization):
    # the frontend sends:  Authorization: Bearer <token>
    if authorization is None:
        raise HTTPException(status_code=401, detail="Please login first")

    token = authorization.replace("Bearer ", "")

    row = conn.execute(
        "SELECT user.id, user.name, user.email, user.role, user.job_role, user.department "
        "FROM session JOIN user ON session.user_id = user.id WHERE session.token = ?",
        (token,),
    ).fetchone()

    if row is None:
        raise HTTPException(status_code=401, detail="Invalid token, login again")

    return dict(row)


def clean_email(email):
    # "  Swarnim@Gmail.com " and "swarnim@gmail.com" are the same email
    return str(email).strip().lower()


def check_admin(user):
    if user["role"] != "Admin":
        raise HTTPException(status_code=403, detail="Only admin can do this")


def count_by_status(tasks):
    counts = {"Pending": 0, "In Progress": 0, "Completed": 0}
    for t in tasks:
        counts[t["status"]] = counts[t["status"]] + 1
    return counts


def get_progress(tasks):
    # progress = percent of tasks that are completed
    if len(tasks) == 0:
        return 0
    done = 0
    for t in tasks:
        if t["status"] == "Completed":
            done = done + 1
    return round(done * 100 / len(tasks))


# this query gives task + name of the person + name of the project
TASK_QUERY = (
    "SELECT task.*, user.name AS assignee_name, project.name AS project_name FROM task "
    "LEFT JOIN user ON task.assigned_to = user.id "
    "LEFT JOIN project ON task.project_id = project.id "
)


@app.get("/health")
async def status():
    return {"status": "healthy"}


@app.post("/auth/register")
async def register_user(data: dict):
    name = data.get("name")
    email = data.get("email")
    password = data.get("password")
    job_role = data.get("job_role")
    department = data.get("department")

    if not name or not email or not password:
        raise HTTPException(status_code=400, detail="name, email and password are required")

    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    email = clean_email(email)
    name = str(name).strip()

    old = conn.execute("SELECT id FROM user WHERE lower(email) = ?", (email,)).fetchone()
    if old is not None:
        raise HTTPException(status_code=400, detail="Email already registered")

    # first user becomes Admin, everyone after is a Member
    total = conn.execute("SELECT COUNT(*) FROM user").fetchone()[0]
    if total == 0:
        role = "Admin"
    else:
        role = "Member"

    # hashing the password with bcrypt
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()

    cur = conn.execute(
        "INSERT INTO user (name, email, password, role, job_role, department) VALUES (?, ?, ?, ?, ?, ?)",
        (name, email, hashed, role, job_role, department),
    )
    conn.commit()

    return {"message": "User registered successfully", "user_id": cur.lastrowid, "role": role}


@app.post("/auth/login")
async def login_user(data: dict):
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        raise HTTPException(status_code=400, detail="email and password are required")

    user = conn.execute("SELECT * FROM user WHERE lower(email) = ?", (clean_email(email),)).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Wrong email or password")

    if not bcrypt.checkpw(password.encode(), user["password"].encode()):
        raise HTTPException(status_code=401, detail="Wrong email or password")

    # make a random token (bcrypt salt is random, base64 makes it safe to send)
    token = base64.b64encode(bcrypt.gensalt()).decode()

    conn.execute("INSERT INTO session (token, user_id) VALUES (?, ?)", (token, user["id"]))
    conn.commit()

    return {
        "message": "User logged in successfully",
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "job_role": user["job_role"],
            "department": user["department"],
        },
    }


@app.get("/auth/me")
async def get_current_user(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    return user


@app.post("/auth/logout")
async def logout_user(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    token = authorization.replace("Bearer ", "")
    conn.execute("DELETE FROM session WHERE token = ?", (token,))
    conn.commit()
    return {"message": "User logged out successfully"}

@app.get("/users")
async def get_all_users(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    rows = conn.execute(
        "SELECT id, name, email, role, job_role, department FROM user"
    ).fetchall()
    return [dict(r) for r in rows]

@app.get("/users/{user_id}")
async def get_user(user_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    row = conn.execute(
        "SELECT id, name, email, role, job_role, department FROM user WHERE id = ?", (user_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return dict(row)

@app.put("/users/{user_id}")
async def update_user(user_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)

    row = conn.execute("SELECT * FROM user WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")

    # you can edit yourself, admin can edit anyone
    if me["id"] != user_id and me["role"] != "Admin":
        raise HTTPException(status_code=403, detail="You can only edit your own profile")

    name = data.get("name", row["name"])
    email = clean_email(data.get("email", row["email"]))
    job_role = data.get("job_role", row["job_role"])
    department = data.get("department", row["department"])
    role = row["role"]

    if not name or not email:
        raise HTTPException(status_code=400, detail="Name and email cannot be empty")

    # check the email is not used by someone else
    other = conn.execute(
        "SELECT id FROM user WHERE lower(email) = ? AND id != ?", (email, user_id)
    ).fetchone()
    if other is not None:
        raise HTTPException(status_code=400, detail="Email already in use")

    # only admin can change the role
    if "role" in data:
        if me["role"] != "Admin":
            raise HTTPException(status_code=403, detail="Only admin can change roles")
        if data["role"] != "Admin" and data["role"] != "Member":
            raise HTTPException(status_code=400, detail="Role must be Admin or Member")
        role = data["role"]

    conn.execute(
        "UPDATE user SET name = ?, email = ?, role = ?, job_role = ?, department = ? WHERE id = ?",
        (name, email, role, job_role, department, user_id),
    )
    conn.commit()
    return {"message": f"User {user_id} updated successfully"}

@app.delete("/users/{user_id}")
async def delete_user(user_id: int, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    row = conn.execute("SELECT id FROM user WHERE id = ?", (user_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")

    if user_id == me["id"]:
        raise HTTPException(status_code=400, detail="You cannot delete yourself")

    projects = conn.execute(
        "SELECT id FROM project WHERE created_by = ?", (user_id,)
    ).fetchone()
    if projects is not None:
        raise HTTPException(status_code=400, detail="This user created projects, delete them first")

    # remove the user's tasks assignment and sessions first
    conn.execute("UPDATE task SET assigned_to = NULL WHERE assigned_to = ?", (user_id,))
    conn.execute("DELETE FROM session WHERE user_id = ?", (user_id,))
    conn.execute("DELETE FROM user WHERE id = ?", (user_id,))
    conn.commit()
    return {"message": f"User {user_id} deleted successfully"}

# projects

@app.post("/projects")
async def create_project(data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    name = data.get("name")
    description = data.get("description")
    start_date = data.get("start_date")
    end_date = data.get("end_date")
    status = data.get("status", "Pending")

    if not name:
        raise HTTPException(status_code=400, detail="Project name is required")
    if status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date")

    cur = conn.execute(
        "INSERT INTO project (name, description, start_date, end_date, status, created_by) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (name, description, start_date, end_date, status, me["id"]),
    )
    conn.commit()
    return {"message": "Project created successfully", "project_id": cur.lastrowid}


@app.get("/projects")
async def get_all_projects(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    rows = conn.execute("SELECT * FROM project").fetchall()

    result = []
    for row in rows:
        project = dict(row)
        tasks = conn.execute(
            "SELECT status FROM task WHERE project_id = ?", (row["id"],)
        ).fetchall()
        project["progress"] = get_progress(tasks)
        result.append(project)
    return result


@app.get("/projects/{project_id}")
async def get_project(project_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)

    project = conn.execute("SELECT * FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    tasks = conn.execute(TASK_QUERY + "WHERE task.project_id = ?", (project_id,)).fetchall()

    result = dict(project)
    result["tasks"] = [dict(t) for t in tasks]
    result["progress"] = get_progress(tasks)
    return result


@app.put("/projects/{project_id}")
async def update_project(project_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    project = conn.execute("SELECT * FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    name = data.get("name", project["name"])
    description = data.get("description", project["description"])
    start_date = data.get("start_date", project["start_date"])
    end_date = data.get("end_date", project["end_date"])
    status = data.get("status", project["status"])

    if not name:
        raise HTTPException(status_code=400, detail="Project name is required")
    if status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date")

    conn.execute(
        "UPDATE project SET name = ?, description = ?, start_date = ?, end_date = ?, status = ? WHERE id = ?",
        (name, description, start_date, end_date, status, project_id),
    )
    conn.commit()
    return {"message": f"Project {project_id} updated successfully"}


@app.delete("/projects/{project_id}")
async def delete_project(project_id: int, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    project = conn.execute("SELECT id FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    # delete the tasks of this project first, then the project
    conn.execute("DELETE FROM task WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM project WHERE id = ?", (project_id,))
    conn.commit()
    return {"message": f"Project {project_id} deleted successfully"}

# tasks

@app.post("/tasks")
async def create_task(data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    title = data.get("title")
    description = data.get("description")
    project_id = data.get("project_id")
    assigned_to = data.get("assigned_to")
    due_date = data.get("due_date")
    priority = data.get("priority", "Medium")
    status = data.get("status", "Pending")

    if not title:
        raise HTTPException(status_code=400, detail="Task title is required")
    if not project_id:
        raise HTTPException(status_code=400, detail="project_id is required")
    if priority not in PRIORITY_LIST:
        raise HTTPException(status_code=400, detail="Priority must be Low, Medium or High")
    if status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")

    project = conn.execute("SELECT id FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if assigned_to is not None:
        person = conn.execute("SELECT id FROM user WHERE id = ?", (assigned_to,)).fetchone()
        if person is None:
            raise HTTPException(status_code=404, detail="Assigned user not found")

    cur = conn.execute(
        "INSERT INTO task (title, description, status, priority, due_date, project_id, assigned_to) "
        "VALUES (?, ?, ?, ?, ?, ?, ?)",
        (title, description, status, priority, due_date, project_id, assigned_to),
    )
    conn.commit()
    return {"message": "Task created successfully", "task_id": cur.lastrowid}


# example: /tasks?project_id=1&status=Completed
@app.get("/tasks")
async def get_all_tasks(
    project_id: int = None,
    status: str = None,
    assigned_to: int = None,
    authorization: str = Header(None),
):
    user = get_logged_in_user(authorization)

    query = TASK_QUERY + "WHERE 1 = 1 "
    values = []

    if project_id is not None:
        query = query + "AND task.project_id = ? "
        values.append(project_id)
    if status is not None:
        query = query + "AND task.status = ? "
        values.append(status)
    if assigned_to is not None:
        query = query + "AND task.assigned_to = ? "
        values.append(assigned_to)

    query = query + "ORDER BY task.id"
    rows = conn.execute(query, values).fetchall()
    return [dict(r) for r in rows]


@app.get("/tasks/{task_id}")
async def get_task(task_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)

    row = conn.execute(TASK_QUERY + "WHERE task.id = ?", (task_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return dict(row)


@app.put("/tasks/{task_id}")
async def update_task(task_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    task = conn.execute("SELECT * FROM task WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    title = data.get("title", task["title"])
    description = data.get("description", task["description"])
    project_id = data.get("project_id", task["project_id"])
    assigned_to = data.get("assigned_to", task["assigned_to"])
    due_date = data.get("due_date", task["due_date"])
    priority = data.get("priority", task["priority"])
    status = data.get("status", task["status"])

    if not title:
        raise HTTPException(status_code=400, detail="Task title is required")
    if priority not in PRIORITY_LIST:
        raise HTTPException(status_code=400, detail="Priority must be Low, Medium or High")
    if status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")

    project = conn.execute("SELECT id FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    if assigned_to is not None:
        person = conn.execute("SELECT id FROM user WHERE id = ?", (assigned_to,)).fetchone()
        if person is None:
            raise HTTPException(status_code=404, detail="Assigned user not found")

    conn.execute(
        "UPDATE task SET title = ?, description = ?, project_id = ?, assigned_to = ?, "
        "due_date = ?, priority = ?, status = ? WHERE id = ?",
        (title, description, project_id, assigned_to, due_date, priority, status, task_id),
    )
    conn.commit()
    return {"message": f"Task {task_id} updated successfully"}


@app.delete("/tasks/{task_id}")
async def delete_task(task_id: int, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    task = conn.execute("SELECT id FROM task WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    conn.execute("DELETE FROM task WHERE id = ?", (task_id,))
    conn.commit()
    return {"message": f"Task {task_id} deleted successfully"}


@app.put("/tasks/{task_id}/assign")
async def assign_task(task_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    assigned_to = data.get("assigned_to")

    task = conn.execute("SELECT id FROM task WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    person = conn.execute("SELECT id FROM user WHERE id = ?", (assigned_to,)).fetchone()
    if person is None:
        raise HTTPException(status_code=404, detail="User not found")

    conn.execute("UPDATE task SET assigned_to = ? WHERE id = ?", (assigned_to, task_id))
    conn.commit()
    return {"message": f"Task {task_id} assigned successfully"}


@app.put("/tasks/{task_id}/status")
async def update_task_status(task_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)

    new_status = data.get("status")
    if new_status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")

    task = conn.execute("SELECT * FROM task WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    # admin can change any task and member only their own tasks
    if me["role"] != "Admin" and task["assigned_to"] != me["id"]:
        raise HTTPException(status_code=403, detail="You can only update your own tasks")

    conn.execute("UPDATE task SET status = ? WHERE id = ?", (new_status, task_id))
    conn.commit()
    return {"message": f"Task {task_id} status updated successfully"}

@app.get("/dashboard/admin")
async def get_admin_dashboard(authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    total_users = conn.execute("SELECT COUNT(*) FROM user").fetchone()[0]
    total_projects = conn.execute("SELECT COUNT(*) FROM project").fetchone()[0]
    tasks = conn.execute("SELECT * FROM task").fetchall()

    return {
        "total_users": total_users,
        "total_projects": total_projects,
        "total_tasks": len(tasks),
        "tasks_by_status": count_by_status(tasks),
    }


@app.get("/dashboard/member")
async def get_member_dashboard(authorization: str = Header(None)):
    me = get_logged_in_user(authorization)

    tasks = conn.execute(
        TASK_QUERY + "WHERE task.assigned_to = ? ORDER BY task.id", (me["id"],)
    ).fetchall()

    return {
        "total_my_tasks": len(tasks),
        "tasks_by_status": count_by_status(tasks),
        "my_tasks": [dict(t) for t in tasks],
    }


@app.get("/dashboard/projects/{project_id}/progress")
async def get_project_progress(project_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)

    project = conn.execute("SELECT id FROM project WHERE id = ?", (project_id,)).fetchone()
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")

    tasks = conn.execute("SELECT * FROM task WHERE project_id = ?", (project_id,)).fetchall()

    return {
        "project_id": project_id,
        "total_tasks": len(tasks),
        "tasks_by_status": count_by_status(tasks),
        "progress_percent": get_progress(tasks),
    }

FRONTEND_FOLDER = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND_FOLDER, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    host = "0.0.0.0" if os.getenv("PORT") else "127.0.0.1"
    uvicorn.run(app, host=host, port=port)