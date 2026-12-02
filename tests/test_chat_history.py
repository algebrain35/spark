# tests/test_chat_history.py
from tests.helpers import make_match, signup
from app.db import db


async def test_history_pages_newest_first(client):
    alice_h, alice = await signup(client, "alice@test.dev")
    _, bob = await signup(client, "bob@test.dev")
    match_id = await make_match(alice, bob)
    await db.execute(
        "INSERT INTO messages (match_id, sender_id, body) "
        "SELECT $1, $2, 'msg ' || g FROM generate_series(1, 250) g", match_id, alice)
    url = f"/matches/{match_id}/messages"

    newest = (await client.get(url, headers=alice_h)).json()
    assert [m["body"] for m in newest][::99] == ["msg 151", "msg 250"]   # first and last

    older = (await client.get(url, headers=alice_h, params={"before": newest[0]["id"]})).json()
    assert older[-1]["body"] == "msg 150"


async def test_history_rejects_both_cursors(client):
    alice_h, alice = await signup(client, "alice@test.dev")
    _, bob = await signup(client, "bob@test.dev")
    match_id = await make_match(alice, bob)
    r = await client.get(f"/matches/{match_id}/messages", headers=alice_h,
                         params={"before": str(match_id), "after": str(match_id)})
    assert r.status_code == 422


async def test_history_hidden_from_non_members(client):
    _, alice = await signup(client, "alice@test.dev")
    _, bob = await signup(client, "bob@test.dev")
    carol_h, _ = await signup(client, "carol@test.dev")
    match_id = await make_match(alice, bob)
    r = await client.get(f"/matches/{match_id}/messages", headers=carol_h)
    assert r.status_code == 404