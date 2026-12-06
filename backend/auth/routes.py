import base64
import bcrypt
from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from google.oauth2 import id_token
from google.auth.exceptions import TransportError
from google.auth.transport import requests as google_requests
from core.config import GOOGLE_CLIENT_ID
from db.database import conn
from core.dependencies import get_logged_in_user, check_admin
from core.utils import clean_email

router = APIRouter()


@router.post("/auth/register")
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


@router.post("/auth/login")
async def login_user(data: dict):
    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        raise HTTPException(status_code=400, detail="email and password are required")

    user = conn.execute("SELECT * FROM user WHERE lower(email) = ?", (clean_email(email),)).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Wrong email or password")

    # a user who only uses Google has no password
    if user["password"] is None or not bcrypt.checkpw(password.encode(), user["password"].encode()):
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


@router.get("/config")
async def get_config():
    # the login page asks for this so the Client ID is not hardcoded in app.js
    return {"google_client_id": GOOGLE_CLIENT_ID}


@router.post("/auth/google")
async def login_with_google(data: dict):
    credential = data.get("credential")
    if not credential or not GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=400, detail="Google sign-in is not set up on the server")

    # Google signed this token. This checks the signature, the expiry and that
    # it was made for OUR client id. Never trust the token without this check.
    try:
        info = await run_in_threadpool(
            id_token.verify_oauth2_token,
            credential,
            google_requests.Request(),
            GOOGLE_CLIENT_ID,
            10,  # allow 10 seconds of clock difference
        )
    except ValueError:
        raise HTTPException(status_code=401, detail="Invalid Google token")
    except TransportError:
        # the server could not download Google's public keys (no internet, firewall...)
        raise HTTPException(status_code=503, detail="Could not reach Google to check your sign-in. Try again.")

    if not info.get("email_verified"):
        raise HTTPException(status_code=401, detail="Your Google email is not verified")

    email = clean_email(info["email"])
    google_id = info["sub"]  # Google's permanent id for this person
    name = info.get("name") or email

    user = conn.execute(
        "SELECT * FROM user WHERE google_id = ? OR lower(email) = ?", (google_id, email)
    ).fetchone()

    if user is None:
        # same rule as sign up: first user becomes Admin, everyone after is a Member
        total = conn.execute("SELECT COUNT(*) FROM user").fetchone()[0]
        role = "Admin" if total == 0 else "Member"
        cur = conn.execute(
            "INSERT INTO user (name, email, password, role, google_id) VALUES (?, ?, NULL, ?, ?)",
            (name, email, role, google_id),
        )
        conn.commit()
        user_id = cur.lastrowid
    else:
        user_id = user["id"]
        if user["google_id"] is None:
            # this email already has an account: link the Google account to it
            conn.execute("UPDATE user SET google_id = ? WHERE id = ?", (google_id, user_id))
            conn.commit()

    # same kind of token as /auth/login
    token = base64.b64encode(bcrypt.gensalt()).decode()
    conn.execute("INSERT INTO session (token, user_id) VALUES (?, ?)", (token, user_id))
    conn.commit()

    me = conn.execute(
        "SELECT id, name, email, role, job_role, department FROM user WHERE id = ?", (user_id,)
    ).fetchone()
    return {"message": "User logged in successfully", "token": token, "user": dict(me)}


@router.get("/auth/me")
async def get_current_user(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    return user


@router.post("/auth/logout")
async def logout_user(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    token = authorization.replace("Bearer ", "")
    conn.execute("DELETE FROM session WHERE token = ?", (token,))
    conn.commit()
    return {"message": "User logged out successfully"}

@router.get("/users")
async def get_all_users(authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    rows = conn.execute(
        "SELECT id, name, email, role, job_role, department FROM user"
    ).fetchall()
    return [dict(r) for r in rows]

@router.get("/users/{user_id}")
async def get_user(user_id: int, authorization: str = Header(None)):
    user = get_logged_in_user(authorization)
    row = conn.execute(
        "SELECT id, name, email, role, job_role, department FROM user WHERE id = ?", (user_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail="User not found")
    return dict(row)

@router.put("/users/{user_id}")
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

@router.delete("/users/{user_id}")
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
