from fastapi import APIRouter, Header, HTTPException
from db.database import conn
from core.config import TASK_QUERY
from core.dependencies import get_logged_in_user, check_admin
from core.utils import count_by_status, get_progress

router = APIRouter()


@router.get("/dashboard/admin")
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


@router.get("/dashboard/member")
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


@router.get("/dashboard/projects/{project_id}/progress")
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
