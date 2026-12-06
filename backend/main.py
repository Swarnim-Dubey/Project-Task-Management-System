import os
from pathlib import Path
from fastapi import FastAPI, Response
from fastapi.staticfiles import StaticFiles

from db.database import create_tables

# make the tables (only if they don't exist yet)
create_tables()

from auth.routes import router as auth_router
from projects.routes import router as projects_router
from tasks.routes import router as tasks_router
from dashboard.routes import router as dashboard_router

app = FastAPI()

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


@app.get("/health")
async def status():
    return {"status": "healthy"}


app.include_router(auth_router)
app.include_router(projects_router)
app.include_router(tasks_router)
app.include_router(dashboard_router)

# the frontend must be mounted LAST, after all the routers
FRONTEND_FOLDER = Path(__file__).resolve().parent.parent / "frontend"
app.mount("/", StaticFiles(directory=FRONTEND_FOLDER, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    host = "0.0.0.0" if os.getenv("PORT") else "127.0.0.1"
    uvicorn.run(app, host=host, port=port)
