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

TORONTO = (43.6532, -79.3832)


async def make_profile(client, headers, user_id, *, name="Test", gender="woman",
                       birth_date="1998-05-01", lat=TORONTO[0], lng=TORONTO[1], photo=True):
    """A complete, deck-ready user: profile, location and (by default) one photo."""
    r = await client.put("/profiles/me", headers=headers,
                         json={"name": name, "birth_date": birth_date, "gender": gender})
    assert r.status_code == 200, r.text
    r = await client.put("/profiles/me/location", headers=headers,
                         json={"latitude": lat, "longitude": lng, "timezone": "America/Toronto"})
    assert r.status_code == 204, r.text
    if photo:
        await db.execute("INSERT INTO photos (user_id, object_key, position) VALUES ($1, 'seed/p1.jpg', 0)",
                         user_id)


async def make_user(client, email, **profile):
    """Sign up and build a deck-ready profile. Returns (headers, user_id)."""
    headers, user_id = await signup(client, email)
    await make_profile(client, headers, user_id, **profile)
    return headers, user_id
