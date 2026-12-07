from app.profiles.storage import MEDIA_DIR
from tests.helpers import make_user, signup
PROFILE = {"name": "Anwar", "birth_date": "2006-05-29", "gender": "man"}
def jpeg(tag: str) -> bytes:
    return b"\xff\xd8\xff\xe0" + tag.encode()
async def upload(client, headers, data: bytes):
    return await client.post("/profiles/me/photos", headers=headers,
                             files={"file": ("photo.jpg", data, "image/jpeg")})
async def test_upload_then_view_photo(client):
    headers, _ = await signup(client, "anwar@test.dev")
    await client.put("/profiles/me", headers=headers, json=PROFILE)
    r = await upload(client, headers, jpeg("first"))
    assert r.status_code == 200
    [url] = r.json()["photos"]
    path = url[url.index("/media/"):]
    served = await client.get(path)
    assert served.status_code == 200 and served.content == jpeg("first")

async def test_upload_needs_a_profile_and_an_image(client):
    headers, _ = await signup(client, "anwar@test.dev")
    assert (await upload(client, headers, jpeg("x"))).status_code == 409 # no profile yet
    await client.put("/profiles/me", headers=headers, json=PROFILE)
    not_image = await upload(client, headers, b"yo, I'm a text file")
    too_big = await upload(client, headers, jpeg("x" * (5 * 1024 * 1024)))
    assert not_image.status_code == 415 and too_big.status_code == 413

async def test_at_most_six_photos(client):
    headers, _ = await signup(client, "anwar@test.dev")
    await client.put("/profiles/me", headers=headers, json=PROFILE)
    for i in range(6):
        assert (await upload(client, headers, jpeg(str(i)))).status_code == 200
    assert (await upload(client, headers, jpeg("7"))).status_code == 409

async def test_delete_and_make_main_keep_positions_in_order(client):
    headers, _ = await signup(client, "anwar@test.dev")
    await client.put("/profiles/me", headers=headers, json=PROFILE)
    for name in ("a", "b", "c"):
        await upload(client, headers, jpeg(name))
    a, b, c = (await client.get("/profiles/me", headers=headers)).json()["photos"]
    r = await client.put("/profiles/me/photos/2/main", headers=headers)
    assert r.json()["photos"] == [c, a, b]
    r = await client.delete("/profiles/me/photos/1", headers=headers)
    assert r.json()["photos"] == [c, b]
    file_name = a.rsplit("/", 2)[-2:]
    assert not (MEDIA_DIR / file_name[0] / file_name[1]).exists() # file removed as well
    assert (await client.delete("/profiles/me/photos/5", headers=headers)).status_code == 404
    assert (await client.put("/profiles/me/photos/4/main", headers=headers)).status_code == 404

async def test_uploaded_photo_puts_user_in_decks(client):
    anwar_h, _ = await make_user(client, "anwar@test.dev")
    bob_h, _ = await make_user(client, "bob@test.dev", name="Bob", gender="man", photo=False)
    before = (await client.get("/discovery/deck", headers=anwar_h)).json()["cards"]
    await upload(client, bob_h, jpeg("bob"))
    after = (await client.get("/discovery/deck", headers=anwar_h)).json()["cards"]
    assert before == [] and [card["name"] for card in after] == ["Bob"]
