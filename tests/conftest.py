import os

# Set before importing the app, because settings are read at import time.
# load_dotenv() won't override values that are already set.
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql://spark:spark@localhost:5432/spark_test")
os.environ.setdefault("JWT_SECRET", "test-secret-that-is-at-least-32-bytes-long")
import tempfile
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp()
import pytest
from httpx import ASGITransport, AsyncClient

from app.db import db
from app.main import app


@pytest.fixture
async def client():
    # Connect db directly instead of running main.py's lifespan, so REST tests
    # don't need Redis or the chat listener.
    await db.connect(os.environ["DATABASE_URL"])
    await db.execute("TRUNCATE users CASCADE")      # every table hangs off users
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c
    await db.close()


async def signup(client, email):
    r = await client.post("/auth/signup", json={"email": email, "password": "password123"})
    body = r.json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user_id"]


async def make_match(a, b):
    return await db.fetchval(
        "INSERT INTO matches (user_a, user_b) "
        "VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid)) RETURNING id", a, b)