# tests/helpers.py
from app.db import db


async def signup(client, email):
    r = await client.post("/auth/signup", json={"email": email, "password": "password123"})
    body = r.json()
    return {"Authorization": f"Bearer {body['token']}"}, body["user_id"]


async def make_match(a, b):
    return await db.fetchval(
        "INSERT INTO matches (user_a, user_b) "
        "VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid)) RETURNING id", a, b)