"""
Profiles module: owns the profiles, preferences and photos tables.
Other modules call these functions; they never query those tables (spec design rule 2).
"""

from datetime import date
from pathlib import Path
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from app.db import db
from app.settings import PUBLIC_BASE_URL, UPLOAD_DIR

GENDERS = ("woman", "man", "nonbinary")

# Seed data uses keys like "seed/placeholder-01.jpg"; those get stand-in pictures.
# At scale: store files in S3-compatible storage and serve them with signed URLs.
PHOTO_URL = "https://picsum.photos/seed/{key}/600/800"
MAX_PHOTOS = 6                       # positions 0-5 (photos table check)
MAX_PHOTO_BYTES = 5 * 1024 * 1024
UPLOAD_PATH = Path(UPLOAD_DIR)


class ProfileMissing(Exception):
    """The user hasn't created a profile yet."""


class PhotoLimit(Exception):
    """The user already has MAX_PHOTOS photos."""


def photo_url(object_key: str) -> str:
    if object_key.startswith("seed/"):
        return PHOTO_URL.format(key=object_key.replace("/", "-"))
    return f"{PUBLIC_BASE_URL}/uploads/{object_key}"


def age_on(birth_date: date, today: date | None = None) -> int:
    today = today or date.today()
    return today.year - birth_date.year - ((today.month, today.day) < (birth_date.month, birth_date.day))


def is_valid_timezone(name: str) -> bool:
    try:
        ZoneInfo(name)
        return True
    except (ZoneInfoNotFoundError, ValueError):
        return False


async def get_profile(user_id: UUID) -> dict | None:
    row = await db.fetchrow(
        """
        SELECT p.user_id, p.name, p.birth_date, p.gender, p.bio,
               pr.min_age, pr.max_age, pr.max_distance_km, pr.show_genders,
               p.location IS NOT NULL AS has_location
        FROM profiles p
        JOIN preferences pr USING (user_id)
        WHERE p.user_id = $1
        """,
        user_id,
    )
    if row is None:
        return None
    photos = await db.fetch(
        "SELECT object_key FROM photos WHERE user_id = $1 ORDER BY position", user_id
    )
    return {
        "user_id": row["user_id"],
        "name": row["name"],
        "birth_date": row["birth_date"],
        "age": age_on(row["birth_date"]),
        "gender": row["gender"],
        "bio": row["bio"],
        "photos": [photo_url(p["object_key"]) for p in photos],
        "has_location": row["has_location"],
        "preferences": {
            "min_age": row["min_age"],
            "max_age": row["max_age"],
            "max_distance_km": row["max_distance_km"],
            "show_genders": list(row["show_genders"]),
        },
    }


async def save_profile(user_id: UUID, name: str, birth_date: date, gender: str, bio: str) -> None:
    """Create or update the profile. A new profile also gets default preferences."""
    async with db.acquire() as conn, conn.transaction():
        await conn.execute(
            """
            INSERT INTO profiles (user_id, name, birth_date, gender, bio, last_active_at)
            VALUES ($1, $2, $3, $4, $5, now())
            ON CONFLICT (user_id) DO UPDATE
                SET name = EXCLUDED.name, birth_date = EXCLUDED.birth_date,
                    gender = EXCLUDED.gender, bio = EXCLUDED.bio, last_active_at = now()
            """,
            user_id, name, birth_date, gender, bio,
        )
        # Default: show everyone 18-99 within 50 km, so a new user's deck isn't empty.
        await conn.execute(
            "INSERT INTO preferences (user_id, show_genders) VALUES ($1, $2) "
            "ON CONFLICT (user_id) DO NOTHING",
            user_id, list(GENDERS),
        )


async def save_preferences(user_id: UUID, min_age: int, max_age: int,
                           max_distance_km: int, show_genders: list[str]) -> None:
    status = await db.execute(
        """
        UPDATE preferences
        SET min_age = $2, max_age = $3, max_distance_km = $4, show_genders = $5
        WHERE user_id = $1
        """,
        user_id, min_age, max_age, max_distance_km, show_genders,
    )
    if status == "UPDATE 0":
        raise ProfileMissing()


async def save_location(user_id: UUID, latitude: float, longitude: float, timezone: str) -> None:
    """Spec section 5: sent on app open and at most every 15 minutes; also marks the user active."""
    status = await db.execute(
        """
        UPDATE profiles
        SET location = ST_SetSRID(ST_MakePoint($3::float8, $2::float8), 4326)::geography,
            location_updated_at = now(), last_active_at = now(), timezone = $4
        WHERE user_id = $1
        """,
        user_id, latitude, longitude, timezone,   # ST_MakePoint takes (longitude, latitude)
    )
    if status == "UPDATE 0":
        raise ProfileMissing()


async def get_timezone(user_id: UUID) -> str:
    return await db.fetchval("SELECT timezone FROM profiles WHERE user_id = $1", user_id) or "UTC"


async def get_summaries(user_ids: list[UUID]) -> dict[UUID, dict]:
    """Name and first photo for each user, for lists like the Matches tab."""
    rows = await db.fetch(
        """
        SELECT p.user_id, p.name,
               (SELECT object_key FROM photos ph
                WHERE ph.user_id = p.user_id ORDER BY position LIMIT 1) AS photo_key
        FROM profiles p
        WHERE p.user_id = ANY($1::uuid[])
        """,
        user_ids,
    )
    return {
        r["user_id"]: {"name": r["name"],
                       "photo": photo_url(r["photo_key"]) if r["photo_key"] else None}
        for r in rows
    }


def image_extension(data: bytes) -> str | None:
    """Check the file's first bytes, because the client's Content-Type can't be trusted."""
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


async def add_photo(user_id: UUID, object_key: str) -> None:
    """Put the photo in the lowest free slot (0 is the main photo)."""
    async with db.acquire() as conn, conn.transaction():
        # Lock the profile row so two simultaneous uploads can't pick the same slot.
        if await conn.fetchval(
                "SELECT user_id FROM profiles WHERE user_id = $1 FOR UPDATE", user_id) is None:
            raise ProfileMissing()
        rows = await conn.fetch("SELECT position FROM photos WHERE user_id = $1", user_id)
        taken = {r["position"] for r in rows}
        free = next((p for p in range(MAX_PHOTOS) if p not in taken), None)
        if free is None:
            raise PhotoLimit()
        await conn.execute(
            "INSERT INTO photos (user_id, object_key, position) VALUES ($1, $2, $3)",
            user_id, object_key, free,
        )


async def upload_photo(user_id: UUID, data: bytes, extension: str) -> None:
    key = f"{user_id}/{uuid4().hex}{extension}"
    path = UPLOAD_PATH / key
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    try:
        await add_photo(user_id, key)
    except Exception:
        path.unlink(missing_ok=True)      # don't leave an orphan file behind
        raise