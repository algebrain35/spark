from tests.helpers import make_user, signup

PROFILE = {"name": "Alice", "birth_date": "1998-05-01", "gender": "woman", "bio": "Hi"}


async def test_create_and_read_profile(client):
    headers, _ = await signup(client, "alice@test.dev")
    assert (await client.get("/profiles/me", headers=headers)).status_code == 404

    r = await client.put("/profiles/me", headers=headers, json=PROFILE)
    assert r.status_code == 200
    me = r.json()
    assert me["name"] == "Alice" and me["age"] >= 18
    assert me["preferences"]["show_genders"] == ["woman", "man", "nonbinary"]   # default: everyone


async def test_profile_rejects_under_18_and_long_bio(client):              # PRO-1
    headers, _ = await signup(client, "alice@test.dev")
    young = await client.put("/profiles/me", headers=headers, json={**PROFILE, "birth_date": "2015-01-01"})
    long_bio = await client.put("/profiles/me", headers=headers, json={**PROFILE, "bio": "x" * 501})
    assert young.status_code == long_bio.status_code == 422


async def test_preferences_validation(client):                              # PRO-3
    headers, _ = await make_user(client, "alice@test.dev")
    bad = {"min_age": 30, "max_age": 25, "max_distance_km": 50, "show_genders": ["man"]}
    under_18 = {"min_age": 17, "max_age": 25, "max_distance_km": 50, "show_genders": ["man"]}
    good = {"min_age": 25, "max_age": 35, "max_distance_km": 20, "show_genders": ["man"]}
    assert (await client.put("/profiles/me/preferences", headers=headers, json=bad)).status_code == 422
    assert (await client.put("/profiles/me/preferences", headers=headers, json=under_18)).status_code == 422
    r = await client.put("/profiles/me/preferences", headers=headers, json=good)
    assert r.status_code == 200 and r.json()["preferences"]["max_distance_km"] == 20


async def test_location_needs_profile_and_valid_timezone(client):           # PRO-4
    headers, _ = await signup(client, "alice@test.dev")
    loc = {"latitude": 43.65, "longitude": -79.38, "timezone": "America/Toronto"}
    assert (await client.put("/profiles/me/location", headers=headers, json=loc)).status_code == 409

    await client.put("/profiles/me", headers=headers, json=PROFILE)
    bad_tz = await client.put("/profiles/me/location", headers=headers, json={**loc, "timezone": "Mars/Base"})
    assert bad_tz.status_code == 422
    assert (await client.put("/profiles/me/location", headers=headers, json=loc)).status_code == 204
