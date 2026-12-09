from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles


from app import auth, chat, discovery, profiles, safety, swipes
from app.db import db
from app.profiles.storage import MEDIA_DIR

from app.redis_client import r
from app.settings import DATABASE_URL


@asynccontextmanager
async def lifespan(app: FastAPI):
    await db.connect(DATABASE_URL)       # first: chat and every route need it
    try:
        async with chat.lifespan(app):   # chat listener runs while the app serves requests
            yield
    finally:
        await db.close()                 # after chat has stopped
        await r.aclose()


# FastAPI's built-in OpenTelemetry export is off: Spark doesn't use it, and
# version mismatches in it broke every test run in CI (Dec 8).
app = FastAPI(lifespan=lifespan, telemetry={"tracing": False, "metrics": False, "logs": False})

# Lets the Expo web preview (a browser page on port 8081) call this API.
# Phones don't need this; browsers block cross-origin requests without it.
# At scale: list the real web origins explicitly instead of a local-network pattern.
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(profiles.router)
app.include_router(discovery.router)
app.include_router(swipes.router)
app.include_router(chat.router)
app.include_router(safety.router)   # built now
app.mount("/media", StaticFiles(directory=MEDIA_DIR), name="media") # uploaded profile photos



@app.get("/health")
async def health():
    try:
        await db.fetchval("SELECT 1")
        await r.ping()
    except Exception:
        return JSONResponse({"status": "unhealthy"}, status_code=503)
    return {"status": "ok"}