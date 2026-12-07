from app.db import db
from tests.helpers import make_match, make_user, signup
NOBODY = "00000000-0000-7000-8000-000000000000"
async def test_block_hides_both_ways_and_unmatches(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    await make_match(alice, bob)
    r = await client.post("/blocks", headers=alice_h, json={"user_id": bob})
    assert r.status_code == 204
    assert (await client.get("/matches", headers=bob_h)).json() == []
    swipe = await client.post("/swipes", headers=bob_h, json={"target_id": alice, "direction": "like"})
    assert swipe.status_code == 404                                            # Bob can't reach Alice
    again = await client.post("/blocks", headers=alice_h, json={"user_id": bob})
    assert again.status_code == 204                                            # blocking twice is fine

async def test_cannot_block_self_or_missing_user(client):
    alice_h, alice = await signup(client, "alice@test.dev")
    assert (await client.post("/blocks", headers=alice_h, json={"user_id": alice})).status_code == 404
    assert (await client.post("/blocks", headers=alice_h, json={"user_id": NOBODY})).status_code == 404

async def test_report_is_saved_for_review(client):
    alice_h, alice = await signup(client, "alice@test.dev")
    _, bob = await signup(client, "bob@test.dev")
    r = await client.post("/reports", headers=alice_h,
                          json={"user_id": bob, "reason": "spam", "details": "Sends links"})
    assert r.status_code == 201
    row = await db.fetchrow("SELECT reporter_id, reported_id, reason, status FROM reports")
    assert (str(row["reporter_id"]), str(row["reported_id"])) == (alice, bob)
    assert (row["reason"], row["status"]) == ("spam", "open")
    self_report = await client.post("/reports", headers=alice_h, json={"user_id": alice, "reason": "spam"})
    no_reason = await client.post("/reports", headers=alice_h, json={"user_id": bob, "reason": ""})
    assert self_report.status_code == 404 and no_reason.status_code == 422

async def test_unmatch_closes_the_chat_for_both(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    match_id = await make_match(alice, bob)
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=alice_h)).status_code == 204
    assert (await client.get("/matches", headers=bob_h)).json() == []
    assert (await client.get(f"/matches/{match_id}/messages", headers=bob_h)).status_code == 404
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=bob_h)).status_code == 404

async def test_only_people_in_the_match_can_unmatch(client):
    _, alice = await signup(client, "alice@test.dev")
    _, bob = await signup(client, "bob@test.dev")
    carol_h, _ = await signup(client, "carol@test.dev")
    match_id = await make_match(alice, bob)
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=carol_h)).status_code == 404
    assert await db.fetchval("SELECT unmatched_at FROM matches") is None

async def test_delete_account_removes_everything(client):
    alice_h, alice = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    match_id = await make_match(alice, bob)
    await db.execute("INSERT INTO messages (match_id, sender_id, body) VALUES ($1, $2, 'hi')", match_id, alice)
    await client.post("/reports", headers=bob_h, json={"user_id": alice, "reason": "spam"})
    assert (await client.delete("/account", headers=alice_h)).status_code == 204
    assert (await client.get("/matches", headers=bob_h)).json() == []
    assert await db.fetchval("SELECT count(*) FROM messages") == 0
    assert await db.fetchval("SELECT count(*) FROM profiles WHERE user_id = $1", alice) == 0
    login = await client.post("/auth/signin", json={"email": "alice@test.dev", "password": "password123"})
    assert login.status_code == 401
    assert await db.fetchval("SELECT reported_id FROM reports") is None


async def test_safety_needs_a_token(client):
    assert (await client.post("/blocks", json={"user_id": NOBODY})).status_code == 401
    assert (await client.post("/reports", json={"user_id": NOBODY, "reason": "spam"})).status_code == 401
    assert (await client.post(f"/matches/{NOBODY}/unmatch")).status_code == 401
    assert (await client.delete("/account")).status_code == 401
