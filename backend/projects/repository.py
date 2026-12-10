from db.database import conn
from core.config import TASK_QUERY

def get_all():
    rows = conn.execute("SELECT * FROM project").fetchall()
    return [dict(r) for r in rows]

def get_by_id(project_id):
    row = conn.execute("SELECT * FROM project WHERE id = ?", (project_id,)).fetchone()
    if row is None:
        return None
    return dict(row)

def get_task_statuses(project_id):
    # only the status column is needed to work out the progress
    return conn.execute(
        "SELECT status FROM task WHERE project_id = ?", (project_id,)
    ).fetchall()

def get_tasks(project_id):
    # tasks of one project with assignee_name and project_name
    rows = conn.execute(TASK_QUERY + "WHERE task.project_id = ?", (project_id,)).fetchall()
    return [dict(r) for r in rows]

def create(name, description, start_date, end_date, status, created_by):
    cur = conn.execute(
        "INSERT INTO project (name, description, start_date, end_date, status, created_by) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (name, description, start_date, end_date, status, created_by),
    )
    conn.commit()
    return cur.lastrowid

def update(project_id, name, description, start_date, end_date, status):
    conn.execute(
        "UPDATE project SET name = ?, description = ?, start_date = ?, end_date = ?, status = ? WHERE id = ?",
        (name, description, start_date, end_date, status, project_id),
    )
    conn.commit()

def delete(project_id):
    # delete the tasks of this project first, then the project
    conn.execute("DELETE FROM task WHERE project_id = ?", (project_id,))
    conn.execute("DELETE FROM project WHERE id = ?", (project_id,))
    conn.commit()