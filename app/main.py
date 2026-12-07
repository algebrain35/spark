from contextlib import asynccontextmanager

from fastapi import FastAPI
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


app = FastAPI(lifespan=lifespan)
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