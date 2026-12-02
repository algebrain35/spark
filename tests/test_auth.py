from uuid import uuid4

from tests.helpers import signup

CREDS = {"password": "password123"}


async def test_signup_returns_token(client):
    r = await client.post("/auth/signup", json={"email": "new@test.dev", **CREDS})
    assert r.status_code == 201
    assert r.json()["token"] and r.json()["user_id"]


async def test_signup_rejects_duplicate_email_any_case(client):
    await signup(client, "alice@test.dev")
    r = await client.post("/auth/signup", json={"email": "ALICE@test.dev", **CREDS})
    assert r.status_code == 409


async def test_signup_rejects_short_password(client):
    r = await client.post("/auth/signup", json={"email": "new@test.dev", "password": "short"})
    assert r.status_code == 422


async def test_signin_ignores_email_case(client):
    await signup(client, "alice@test.dev")
    r = await client.post("/auth/signin", json={"email": "Alice@Test.dev", **CREDS})
    assert r.status_code == 200


async def test_wrong_password_and_unknown_email_look_identical(client):
    await signup(client, "alice@test.dev")
    wrong = await client.post("/auth/signin", json={"email": "alice@test.dev", "password": "not-it"})
    unknown = await client.post("/auth/signin", json={"email": "nobody@test.dev", **CREDS})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


async def test_protected_endpoint_rejects_missing_and_bad_tokens(client):
    url = f"/matches/{uuid4()}/messages"
    assert (await client.get(url)).status_code == 401
    assert (await client.get(url, headers={"Authorization": "Bearer junk"})).status_code == 401