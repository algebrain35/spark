from app.db import db
from tests.helpers import make_user, signup

NEARBY = (43.6532, -79.3600)     # about 2 km east of the default location
FAR = (45.4215, -75.6972)        # Ottawa, about 350 km away


async def deck_ids(client, headers):
    r = await client.get("/discovery/deck", headers=headers)
    assert r.status_code == 200, r.text
    return [card["user_id"] for card in r.json()["cards"]]


async def test_deck_needs_profile_and_location(client):
    headers, _ = await signup(client, "alice@test.dev")
    assert (await client.get("/discovery/deck", headers=headers)).status_code == 409


async def test_deck_shows_nearby_and_hides_far_and_photoless(client):      # DIS-1
    alice_h, _ = await make_user(client, "alice@test.dev", name="Alice")
    _, bob = await make_user(client, "bob@test.dev", name="Bob", gender="man", lat=NEARBY[0], lng=NEARBY[1])
    _, carol = await make_user(client, "carol@test.dev", lat=FAR[0], lng=FAR[1])
    _, dan = await make_user(client, "dan@test.dev", gender="man", photo=False)

    ids = await deck_ids(client, alice_h)
    assert bob in ids
    assert carol not in ids and dan not in ids


async def test_deck_respects_preferences_both_ways(client):
    alice_h, _ = await make_user(client, "alice@test.dev")
    bob_h, bob = await make_user(client, "bob@test.dev", gender="man")
    # Bob only wants to see men, so Alice must not see Bob either.
    await client.put("/profiles/me/preferences", headers=bob_h,
                     json={"min_age": 18, "max_age": 99, "max_distance_km": 50, "show_genders": ["man"]})
    assert bob not in await deck_ids(client, alice_h)


async def test_inactive_users_hidden(client):                                # D11
    alice_h, _ = await make_user(client, "alice@test.dev")
    _, bob = await make_user(client, "bob@test.dev", gender="man")
    await db.execute("UPDATE profiles SET last_active_at = now() - interval '45 days' WHERE user_id = $1", bob)
    assert bob not in await deck_ids(client, alice_h)


async def test_swiped_people_leave_the_deck(client):                         # DIS-2
    alice_h, _ = await make_user(client, "alice@test.dev")
    _, bob = await make_user(client, "bob@test.dev", gender="man")
    _, carl = await make_user(client, "carl@test.dev", gender="man")
    await client.post("/swipes", headers=alice_h, json={"target_id": bob, "direction": "like"})
    await client.post("/swipes", headers=alice_h, json={"target_id": carl, "direction": "pass"})
    ids = await deck_ids(client, alice_h)
    assert bob not in ids and carl not in ids

    # A pass older than 30 days lets the person come back (D7).
    await db.execute("UPDATE swipes SET created_at = now() - interval '31 days' WHERE swiped_id = $1", carl)
    assert carl in await deck_ids(client, alice_h)


async def test_super_liker_first_with_star_and_no_coordinates(client):      # DIS-4, DIS-5
    alice_h, alice = await make_user(client, "alice@test.dev")
    _, near = await make_user(client, "near@test.dev", gender="man")
    star_h, star = await make_user(client, "star@test.dev", gender="man", lat=NEARBY[0], lng=NEARBY[1])
    await client.post("/swipes", headers=star_h, json={"target_id": alice, "direction": "super_like"})

    cards = (await client.get("/discovery/deck", headers=alice_h)).json()["cards"]
    assert cards[0]["user_id"] == star and cards[0]["super_liked_you"] is True
    near_card = next(c for c in cards if c["user_id"] == near)
    assert near_card["super_liked_you"] is False
    assert near_card["distance"] == "Less than 1 km away"
    for card in cards:
        assert not {"location", "latitude", "longitude", "lat", "lng"} & card.keys()

async def test_excluded_ids_are_left_out(client):
    alice_h, _ = await make_user(client, "alice@test.dev")
    _, bob = await make_user(client, "bob@test.dev", gender="man")
    _, carl = await make_user(client, "carl@test.dev", gender="man")

    r = await client.get(
        "/discovery/deck",
        headers=alice_h,
        params=[("excluded_ids", bob)]
    )

    assert r.status_code == 200, r.text
    assert [c["user_id"] for c in r.json()["cards"]] == [carl]

    r = await client.get(
        "/discovery/deck",
        headers=alice_h,
        params=[("excluded_ids", "not-a-uuid")]
    )

    assert r.status_code == 422
