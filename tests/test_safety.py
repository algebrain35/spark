from app.db import db
from tests.helpers import make_match, make_user, signup
NOBODY = "00000000-0000-7000-8000-000000000000"
async def test_block_hides_both_ways_and_unmatches(client):
    hooriya_h, hooriya = await make_user(client, "hooriya@test.dev")
    anwar_h, anwar = await make_user(client, "anwar@test.dev", gender="man")
    await make_match(hooriya, anwar)
    r = await client.post("/blocks", headers=hooriya_h, json={"user_id": anwar})
    assert r.status_code == 204
    assert (await client.get("/matches", headers=anwar_h)).json() == []
    swipe = await client.post("/swipes", headers=anwar_h, json={"target_id": hooriya, "direction": "like"})
    assert swipe.status_code == 404                                            #Anwar cant reach Hooriya
    again = await client.post("/blocks", headers=hooriya_h, json={"user_id": anwar})
    assert again.status_code == 204                                            #blocking twice is fine
async def test_cannot_block_self_or_missing_user(client):
    hooriya_h, hooriya = await signup(client, "hooriya@test.dev")
    assert (await client.post("/blocks", headers=hooriya_h, json={"user_id": hooriya})).status_code == 404
    assert (await client.post("/blocks", headers=hooriya_h, json={"user_id": NOBODY})).status_code == 404
async def test_report_is_saved_for_review(client):
    hooriya_h, hooriya = await signup(client, "hooriya@test.dev")
    _, anwar = await signup(client, "anwar@test.dev")
    r = await client.post("/reports", headers=hooriya_h,
                          json={"user_id": anwar, "reason": "spam", "details": "Sends links"})
    assert r.status_code == 201
    row = await db.fetchrow("SELECT reporter_id, reported_id, reason, status FROM reports")
    assert (str(row["reporter_id"]), str(row["reported_id"])) == (hooriya, anwar)
    assert (row["reason"], row["status"]) == ("spam", "open")
    self_report = await client.post("/reports", headers=hooriya_h, json={"user_id": hooriya, "reason": "spam"})
    no_reason = await client.post("/reports", headers=hooriya_h, json={"user_id": anwar, "reason": ""})
    made_up = await client.post("/reports", headers=hooriya_h, json={"user_id": anwar, "reason": "rude"})
    assert self_report.status_code == 404
    assert no_reason.status_code == 422 and made_up.status_code == 422           #fixed list only


async def test_unmatch_closes_the_chat_for_both(client):
    hooriya_h, hooriya = await make_user(client, "hooriya@test.dev")
    anwar_h, anwar = await make_user(client, "anwar@test.dev", gender="man")
    match_id = await make_match(hooriya, anwar)
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=hooriya_h)).status_code == 204
    assert (await client.get("/matches", headers=anwar_h)).json() == []
    assert (await client.get(f"/matches/{match_id}/messages", headers=anwar_h)).status_code == 404
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=anwar_h)).status_code == 404
async def test_only_people_in_the_match_can_unmatch(client):
    _, hooriya = await signup(client, "hooriya@test.dev")
    _, anwar = await signup(client, "anwar@test.dev")
    carol_h, _ = await signup(client, "carol@test.dev")
    match_id = await make_match(hooriya, anwar)
    assert (await client.post(f"/matches/{match_id}/unmatch", headers=carol_h)).status_code == 404
    assert await db.fetchval("SELECT unmatched_at FROM matches") is None
async def test_delete_account_removes_everything(client):                  # D9
    hooriya_h, hooriya = await make_user(client, "hooriya@test.dev")
    anwar_h, anwar = await make_user(client, "anwar@test.dev", gender="man")
    match_id = await make_match(hooriya, anwar)
    await db.execute("INSERT INTO messages (match_id, sender_id, body) VALUES ($1, $2, 'hi')", match_id, hooriya)
    await client.post("/reports", headers=anwar_h, json={"user_id": hooriya, "reason": "spam"})
    assert (await client.delete("/account", headers=hooriya_h)).status_code == 204
    assert (await client.get("/matches", headers=anwar_h)).json() == []
    assert await db.fetchval("SELECT count(*) FROM messages") == 0
    assert await db.fetchval("SELECT count(*) FROM profiles WHERE user_id = $1", hooriya) == 0
    login = await client.post("/auth/signin", json={"email": "hooriya@test.dev", "password": "password123"})
    assert login.status_code == 401
    #The report still stays for review even without Hooriya's id.
    assert await db.fetchval("SELECT reported_id FROM reports") is None
async def test_safety_needs_a_token(client):
    assert (await client.post("/blocks", json={"user_id": NOBODY})).status_code == 401
    assert (await client.post("/reports", json={"user_id": NOBODY, "reason": "spam"})).status_code == 401
    assert (await client.post(f"/matches/{NOBODY}/unmatch")).status_code == 401
    assert (await client.delete("/account")).status_code == 401


async def test_delete_account_removes_photo_files(client):                  # D9
    from pathlib import Path

    from app.settings import UPLOAD_DIR
    from tests.test_profiles import png

    headers, user_id = await make_user(client, "hooriya@test.dev")
    assert (await client.post("/profiles/me/photos", headers=headers, files=png())).status_code == 201
    folder = Path(UPLOAD_DIR) / user_id
    assert any(folder.iterdir())                                            # the file is on disk
    assert (await client.delete("/account", headers=headers)).status_code == 204
    assert not folder.exists()
