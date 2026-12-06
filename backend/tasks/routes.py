from fastapi import APIRouter, Header, HTTPException
from db.database import conn
from core.config import STATUS_LIST, PRIORITY_LIST, TASK_QUERY
from core.dependencies import get_logged_in_user, check_admin

router = APIRouter()


@router.post("/tasks")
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

@router.get("/tasks")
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


@router.get("/tasks/{task_id}")
async def get_task(task_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)

    row = conn.execute(TASK_QUERY + "WHERE task.id = ?", (task_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return dict(row)


@router.put("/tasks/{task_id}")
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


@router.delete("/tasks/{task_id}")
async def delete_task(task_id: int, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    check_admin(me)

    task = conn.execute("SELECT id FROM task WHERE id = ?", (task_id,)).fetchone()
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")

    conn.execute("DELETE FROM task WHERE id = ?", (task_id,))
    conn.commit()
    return {"message": f"Task {task_id} deleted successfully"}


@router.put("/tasks/{task_id}/assign")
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


@router.put("/tasks/{task_id}/status")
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
