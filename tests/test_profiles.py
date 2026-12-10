from io import BytesIO

from PIL import Image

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

def make_png() -> bytes:
    out = BytesIO()
    Image.new("RGB", (40, 40), "blue").save(out, "PNG")
    return out.getvalue()


def jpeg_with_gps() -> bytes:
    img = Image.new("RGB", (40, 40), "red")
    exif = Image.Exif()
    gps = exif.get_ifd(0x8825)
    gps[1], gps[2], gps[3], gps[4] = "N", (43.0, 39.0, 11.5), "W", (79.0, 22.0, 59.5)
    out = BytesIO()
    img.save(out, "JPEG", exif=exif)
    return out.getvalue()


PNG = make_png()


def png(name="a.png"):
    return {"file": (name, PNG, "image/png")}


async def test_upload_photo_and_fetch_it(client):
    headers, _ = await make_user(client, "alice@test.dev", photo=False)
    r = await client.post("/profiles/me/photos", headers=headers, files=png())
    assert r.status_code == 201
    urls = r.json()["photos"]
    assert len(urls) == 1
    assert urls[0].endswith(".jpg")                             # always re-encoded as JPEG
    served = await client.get("/uploads/" + urls[0].split("/uploads/")[1])
    assert served.status_code == 200
    assert Image.open(BytesIO(served.content)).format == "JPEG"


async def test_upload_strips_gps(client):                                   # D12 / NFR-1
    headers, _ = await make_user(client, "alice@test.dev", photo=False)
    original = jpeg_with_gps()
    assert Image.open(BytesIO(original)).getexif().get_ifd(0x8825)      # the test photo has GPS
    r = await client.post("/profiles/me/photos", headers=headers,
                          files={"file": ("a.jpg", original, "image/jpeg")})
    assert r.status_code == 201
    served = (await client.get("/uploads/" + r.json()["photos"][0].split("/uploads/")[1])).content
    assert not Image.open(BytesIO(served)).getexif().get_ifd(0x8825)


async def test_upload_rejects_bad_files(client):
    headers, _ = await make_user(client, "alice@test.dev", photo=False)
    not_image = {"file": ("a.png", b"not an image", "image/png")}      # claims PNG, isn't
    fake_png = {"file": ("a.png", b"\x89PNG\r\n\x1a\n" + b"\x00" * 32, "image/png")}   # PNG header only
    too_big = {"file": ("a.png", PNG + b"0" * (5 * 1024 * 1024), "image/png")}
    assert (await client.post("/profiles/me/photos", headers=headers, files=not_image)).status_code == 415
    assert (await client.post("/profiles/me/photos", headers=headers, files=fake_png)).status_code == 415
    assert (await client.post("/profiles/me/photos", headers=headers, files=too_big)).status_code == 413


async def test_upload_limit_and_needs_profile(client):
    headers, _ = await signup(client, "alice@test.dev")
    assert (await client.post("/profiles/me/photos", headers=headers, files=png())).status_code == 409
    await client.put("/profiles/me", headers=headers, json=PROFILE)
    for _ in range(6):
        assert (await client.post("/profiles/me/photos", headers=headers, files=png())).status_code == 201
    assert (await client.post("/profiles/me/photos", headers=headers, files=png())).status_code == 409


async def upload_n(client, headers, n):
    """Upload n photos; returns the profile's photo URLs afterwards, in slot order."""
    for _ in range(n):
        r = await client.post("/profiles/me/photos", headers=headers, files=png())
        assert r.status_code == 201
    return r.json()["photos"]


async def test_remove_photo_closes_the_gap(client):
    headers, _ = await make_user(client, "alice@test.dev", photo=False)
    before = await upload_n(client, headers, 3)
    r = await client.delete("/profiles/me/photos/1", headers=headers)
    assert r.status_code == 200
    assert r.json()["photos"] == [before[0], before[2]]        # the last photo moved up a slot
    gone = await client.get("/uploads/" + before[1].split("/uploads/")[1])
    assert gone.status_code == 404                              # the file was deleted too
    assert (await client.delete("/profiles/me/photos/2", headers=headers)).status_code == 404   # empty slot
    assert (await client.delete("/profiles/me/photos/9", headers=headers)).status_code == 422   # not a slot


async def test_cannot_touch_someone_elses_photos(client):
    alice, _ = await make_user(client, "alice@test.dev", photo=False)
    bob, _ = await make_user(client, "bob@test.dev", photo=False)
    await upload_n(client, alice, 1)
    assert (await client.delete("/profiles/me/photos/0", headers=bob)).status_code == 404
    assert len((await client.get("/profiles/me", headers=alice)).json()["photos"]) == 1


async def test_reorder_photos(client):
    headers, _ = await make_user(client, "alice@test.dev", photo=False)
    a, b, c = await upload_n(client, headers, 3)
    r = await client.put("/profiles/me/photos/order", headers=headers, json={"order": [2, 0, 1]})
    assert r.status_code == 200
    assert r.json()["photos"] == [c, a, b]                      # slot 0 is the main photo
    for bad in ([0, 1], [0, 0, 1], [0, 1, 3]):                  # missing, duplicate, unknown slot
        r = await client.put("/profiles/me/photos/order", headers=headers, json={"order": bad})
        assert r.status_code == 422