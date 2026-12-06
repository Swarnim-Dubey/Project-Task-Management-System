from fastapi import APIRouter, Header, HTTPException
from db.database import conn
from core.config import STATUS_LIST, TASK_QUERY
from core.dependencies import get_logged_in_user, check_admin
from core.utils import get_progress

router = APIRouter()


@router.post("/projects")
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


@router.get("/projects")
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


@router.get("/projects/{project_id}")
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


@router.put("/projects/{project_id}")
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


@router.delete("/projects/{project_id}")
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
