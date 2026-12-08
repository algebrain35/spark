import os

from dotenv import load_dotenv

load_dotenv()


def _required(name: str) -> str:
    value = os.environ.get(name, "")
    if not value:
        raise RuntimeError(f"{name} is not set: copy .env.example to .env and fill it in")
    return value


DATABASE_URL = _required("DATABASE_URL")
REDIS_URL = _required("REDIS_URL")
JWT_SECRET = _required("JWT_SECRET")

UPLOAD_DIR = os.environ.get("UPLOAD_DIR", "uploads")
# Where phones reach this server. On a real phone set it to your computer's IP in .env.
PUBLIC_BASE_URL = os.environ.get("PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")