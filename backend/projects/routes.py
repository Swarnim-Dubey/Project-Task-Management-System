from fastapi import APIRouter, Header
from core.dependencies import get_logged_in_user
from projects import service

router = APIRouter()

@router.post("/projects")
async def create_project(data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    return service.create_project(me, data)


@router.get("/projects")
async def get_all_projects(authorization: str = Header(None)):
    get_logged_in_user(authorization)
    return service.list_projects()


@router.get("/projects/{project_id}")
async def get_project(project_id: int, authorization: str = Header(None)):
    get_logged_in_user(authorization)
    return service.get_project(project_id)


@router.put("/projects/{project_id}")
async def update_project(project_id: int, data: dict, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    return service.update_project(me, project_id, data)


@router.delete("/projects/{project_id}")
async def delete_project(project_id: int, authorization: str = Header(None)):
    me = get_logged_in_user(authorization)
    return service.delete_project(me, project_id)