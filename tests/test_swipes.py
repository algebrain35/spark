import asyncio

from app.db import db
from tests.helpers import make_user, signup


async def like(client, headers, target, direction="like"):
    return await client.post("/swipes", headers=headers, json={"target_id": target, "direction": direction})


async def test_mutual_like_makes_one_match(client):                          # SWP-2
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")

    first = (await like(client, alice_h, bob)).json()
    second = (await like(client, bob_h, alice)).json()
    assert first == {"matched": False, "match": None}
    assert second["matched"] is True and second["match"]["user_id"] == alice

    matches = (await client.get("/matches", headers=alice_h)).json()
    assert [m["user_id"] for m in matches] == [bob]
    assert matches[0]["name"] == "Test" and matches[0]["photo"]


async def test_repeat_swipe_returns_same_result(client):                     # D5, D15
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    await like(client, alice_h, bob)
    made = (await like(client, bob_h, alice)).json()
    again = (await like(client, bob_h, alice)).json()
    assert again == made
    assert await db.fetchval("SELECT count(*) FROM swipes") == 2


async def test_simultaneous_likes_make_exactly_one_match(client):            # D16
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    a, b = await asyncio.gather(like(client, alice_h, bob), like(client, bob_h, alice))
    assert a.json()["matched"] or b.json()["matched"]
    assert await db.fetchval("SELECT count(*) FROM matches") == 1


async def test_cannot_swipe_self_or_missing_user(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    assert (await like(client, alice_h, alice)).status_code == 404
    assert (await like(client, alice_h, "00000000-0000-7000-8000-000000000000")).status_code == 404


async def test_blocked_user_cannot_be_swiped(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    _, bob = await make_user(client, "bob@test.dev", gender="man")
    await db.execute("INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2)", bob, alice)
    assert (await like(client, alice_h, bob)).status_code == 404


async def test_unmatched_pair_cannot_swipe_again(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    await like(client, alice_h, bob)
    await like(client, bob_h, alice)
    await db.execute("UPDATE matches SET unmatched_at = now()")
    assert (await like(client, alice_h, bob)).status_code == 409
    assert (await client.get("/matches", headers=alice_h)).json() == []


async def test_daily_super_like_limit(client):                               # SWP-3, D14
    alice_h, _ = await make_user(client, "alice@test.dev")
    _, bob = await make_user(client, "bob@test.dev", gender="man")
    _, carl = await make_user(client, "carl@test.dev", gender="man")
    assert (await like(client, alice_h, bob, "super_like")).status_code == 200

    r = await like(client, alice_h, carl, "super_like")
    assert r.status_code == 429
    assert "resets_at" in r.json()["detail"]
    assert (await like(client, alice_h, carl, "like")).status_code == 200     # likes still allowed


async def test_swipes_need_a_token(client):
    assert (await client.post("/swipes", json={"target_id": "00000000-0000-7000-8000-000000000000",
                                               "direction": "like"})).status_code == 401
    assert (await client.get("/matches")).status_code == 401
