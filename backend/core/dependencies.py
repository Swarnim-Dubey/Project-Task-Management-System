from fastapi import HTTPException
from db.database import conn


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


def check_admin(user):
    if user["role"] != "Admin":
        raise HTTPException(status_code=403, detail="Only admin can do this")
