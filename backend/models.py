from typing import Optional
from pydantic import BaseModel, Field


# auth / users
class RegisterIn(BaseModel):
    name: str
    email: str
    password: str = Field(min_length=6)

class LoginIn(BaseModel):
    email: str
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None  # only admin can change this


# projects
class ProjectIn(BaseModel):
    name: str
    description: Optional[str] = None

class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


# tasks
class TaskIn(BaseModel):
    title: str
    description: Optional[str] = None
    project_id: int
    assigned_to: Optional[int] = None

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None

class AssignIn(BaseModel):
    assigned_to: int

class StatusIn(BaseModel):
    status: str

    