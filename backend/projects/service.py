from fastapi import HTTPException
from core.config import STATUS_LIST
from core.dependencies import check_admin
from core.utils import get_progress
from projects import repository


def check_project_data(name, status, start_date, end_date):
    if not name:
        raise HTTPException(status_code=400, detail="Project name is required")
    if status not in STATUS_LIST:
        raise HTTPException(status_code=400, detail="Status must be Pending, In Progress or Completed")
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=400, detail="End date cannot be earlier than start date")


def get_existing_project(project_id):
    project = repository.get_by_id(project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


def list_projects():
    result = []
    for project in repository.get_all():
        tasks = repository.get_task_statuses(project["id"])
        project["progress"] = get_progress(tasks)
        result.append(project)
    return result


def get_project(project_id):
    project = get_existing_project(project_id)
    project["tasks"] = repository.get_tasks(project_id)
    project["progress"] = get_progress(project["tasks"])
    return project


def create_project(me, data):
    check_admin(me)

    name = data.get("name")
    description = data.get("description")
    start_date = data.get("start_date")
    end_date = data.get("end_date")
    status = data.get("status", "Pending")

    check_project_data(name, status, start_date, end_date)

    project_id = repository.create(name, description, start_date, end_date, status, me["id"])
    return {"message": "Project created successfully", "project_id": project_id}


def update_project(me, project_id, data):
    check_admin(me)
    project = get_existing_project(project_id)

    # fields that are not sent keep their old value
    name = data.get("name", project["name"])
    description = data.get("description", project["description"])
    start_date = data.get("start_date", project["start_date"])
    end_date = data.get("end_date", project["end_date"])
    status = data.get("status", project["status"])

    check_project_data(name, status, start_date, end_date)

    repository.update(project_id, name, description, start_date, end_date, status)
    return {"message": f"Project {project_id} updated successfully"}


def delete_project(me, project_id):
    check_admin(me)
    get_existing_project(project_id)

    repository.delete(project_id)
    return {"message": f"Project {project_id} deleted successfully"}