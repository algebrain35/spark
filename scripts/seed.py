#!/usr/bin/env python3
"""
Fill the local database with demo data, so every module can be tested
without signing up 50 people by hand.

    python scripts/seed.py                          # 50 users around the default point
    python scripts/seed.py --lat 43.65 --lng -79.38 # around a point of your choice

Creates (all passwords: password123):
  - alice@seed.spark.test and bob@seed.spark.test, matched, with a short chat
  - about 48 more users within 10 km, with profiles, preferences and placeholder photos
  - edge cases for discovery tests: 2 users inactive for 45 days (D11), 1 with no photo,
    1 soft-deleted account; 3 users who liked Alice and 1 who Super Liked her (D10)

Safe to re-run: it deletes every *@seed.spark.test account first (cascades remove their
data) and recreates them. It refuses to run against anything but a local database
unless you pass --force.

Requires: asyncpg, python-dotenv, argon2-cffi. Run the migrations first.
"""

import argparse
import asyncio
import math
import os
import random
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse

import asyncpg
from argon2 import PasswordHasher
from dotenv import load_dotenv

SEED_DOMAIN = "seed.example.com"
PASSWORD = "password123"
TIMEZONE = "America/Toronto"
RADIUS_KM = 10
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1", "db"}

FIRST_NAMES = [
    "Avery", "Jordan", "Riley", "Sam", "Taylor", "Casey", "Morgan", "Jamie", "Quinn", "Rowan",
    "Priya", "Mateo", "Aisha", "Liam", "Sofia", "Noah", "Mei", "Omar", "Zara", "Ethan",
    "Leila", "Lucas", "Hana", "Diego", "Nina", "Kai", "Amara", "Owen", "Yara", "Felix",
]
GENDERS = ["woman", "man", "nonbinary"]
BIOS = [
    "Coffee first, then adventures.",
    "Ask me about my sourdough starter.",
    "Weekend hiker, weekday coder.",
    "Looking for someone to try new restaurants with.",
    "Dog person. Will show you photos of my dog.",
    "Board games and bad puns.",
    "",
]
CHAT = [
    ("alice", "Hey Bob! I love that your bio mentions hiking."),
    ("bob", "Hi Alice! Yes, I'm out most weekends. Do you hike?"),
    ("alice", "Not as much as I'd like. Any trail you'd recommend?"),
]


def random_point(lat: float, lng: float, radius_km: float) -> tuple[float, float]:
    """A random point within radius_km of (lat, lng), spread evenly over the area."""
    distance = radius_km * math.sqrt(random.random())
    bearing = random.uniform(0, 2 * math.pi)
    dlat = distance * math.cos(bearing) / 111.32
    dlng = distance * math.sin(bearing) / (111.32 * math.cos(math.radians(lat)))
    return lat + dlat, lng + dlng


def random_birth_date(min_age: int = 19, max_age: int = 40) -> date:
    days = random.randint(min_age * 365 + 10, max_age * 365)
    return date.today() - timedelta(days=days)


async def create_user(conn, password_hash, *, email, name, gender, lat, lng,
                      last_active, with_photo=True, deleted=False):
    user_id = await conn.fetchval(
        "INSERT INTO users (email, password_hash, deleted_at) VALUES ($1, $2, $3) RETURNING id",
        email, password_hash, datetime.now(timezone.utc) if deleted else None,
    )
    await conn.execute(
        """
        INSERT INTO profiles (user_id, name, birth_date, gender, bio, location,
                              location_updated_at, last_active_at, timezone)
        VALUES ($1, $2, $3, $4, $5,
                ST_SetSRID(ST_MakePoint($6::float8, $7::float8), 4326)::geography,
                $8, $8, $9)
        """,
        user_id, name, random_birth_date(), gender, random.choice(BIOS),
        lng, lat, last_active, TIMEZONE,   # ST_MakePoint takes (longitude, latitude)
    )
    await conn.execute(
        "INSERT INTO preferences (user_id, min_age, max_age, max_distance_km, show_genders) "
        "VALUES ($1, 18, 60, 50, $2)",
        user_id, GENDERS,                  # wide preferences, so decks are never empty
    )
    if with_photo:
        for position in range(random.randint(1, 3)):
            await conn.execute(
                "INSERT INTO photos (user_id, object_key, position) VALUES ($1, $2, $3)",
                user_id, f"seed/placeholder-{random.randint(1, 12):02d}.jpg", position,
            )
    return user_id


async def seed(conn, lat: float, lng: float, n_users: int) -> dict:
    password_hash = PasswordHasher().hash(PASSWORD)
    now = datetime.now(timezone.utc)

    def recently():
        return now - timedelta(hours=random.randint(1, 72))

    removed = await conn.execute("DELETE FROM users WHERE email LIKE $1", f"%@{SEED_DOMAIN}")

    alice = await create_user(conn, password_hash, email=f"alice@{SEED_DOMAIN}", name="Alice",
                              gender="woman", lat=lat, lng=lng, last_active=now)
    bob_lat, bob_lng = random_point(lat, lng, 2)
    bob = await create_user(conn, password_hash, email=f"bob@{SEED_DOMAIN}", name="Bob",
                            gender="man", lat=bob_lat, lng=bob_lng, last_active=now)

    others = []
    for i in range(n_users - 2):
        p_lat, p_lng = random_point(lat, lng, RADIUS_KM)
        inactive = i < 2       # D11: hidden from decks after 30 days without opening the app
        no_photo = i == 2      # hidden: no photo
        deleted = i == 3       # hidden: account deleted
        user_id = await create_user(
            conn, password_hash,
            email=f"user{i + 1:02d}@{SEED_DOMAIN}",
            name=random.choice(FIRST_NAMES),
            gender=random.choice(GENDERS),
            lat=p_lat, lng=p_lng,
            last_active=now - timedelta(days=45) if inactive else recently(),
            with_photo=not no_photo,
            deleted=deleted,
        )
        others.append(user_id)

    # Alice and Bob liked each other, so they are matched (lower id in user_a, D6).
    await conn.executemany(
        "INSERT INTO swipes (swiper_id, swiped_id, direction) VALUES ($1, $2, 'like')",
        [(alice, bob), (bob, alice)],
    )
    match_id = await conn.fetchval(
        "INSERT INTO matches (user_a, user_b) VALUES (LEAST($1::uuid, $2::uuid), GREATEST($1::uuid, $2::uuid)) "
        "RETURNING id",
        alice, bob,
    )
    senders = {"alice": alice, "bob": bob}
    for i, (who, body) in enumerate(CHAT):
        await conn.execute(
            "INSERT INTO messages (match_id, sender_id, body, read_at) VALUES ($1, $2, $3, $4)",
            match_id, senders[who], body, now if i < len(CHAT) - 1 else None,   # last one unread
        )

    # People who already like Alice, for the deck-ordering rule (D10). Skips the edge-case users.
    active = others[4:]
    likers = random.sample(active, 4)
    await conn.executemany(
        "INSERT INTO swipes (swiper_id, swiped_id, direction) VALUES ($1, $2, $3::swipe_direction)",
        [(likers[0], alice, "super_like")] + [(u, alice, "like") for u in likers[1:]],
    )

    return {"removed": removed, "users": n_users, "match_id": match_id}


async def main() -> None:
    load_dotenv()
    parser = argparse.ArgumentParser(description="Seed the local Spark database with demo data.")
    parser.add_argument("--lat", type=float, default=43.6532, help="centre latitude (default: Toronto)")
    parser.add_argument("--lng", type=float, default=-79.3832, help="centre longitude (default: Toronto)")
    parser.add_argument("--users", type=int, default=50, help="total users to create, at least 10")
    parser.add_argument("--force", action="store_true", help="allow a non-local DATABASE_URL")
    args = parser.parse_args()

    if args.users < 10:
        parser.error("--users must be at least 10")

    url = os.environ["DATABASE_URL"]
    host = urlparse(url).hostname
    if host not in LOCAL_HOSTS and not args.force:
        raise SystemExit(f"Refusing to seed a non-local database ({host}). Pass --force if you're sure.")

    random.seed(3506)          # same data every run, so teammates see the same users
    conn = await asyncpg.connect(url)
    try:
        async with conn.transaction():
            result = await seed(conn, args.lat, args.lng, args.users)
    finally:
        await conn.close()

    print(f"Removed old seed data ({result['removed']}). Created {result['users']} users.")
    print(f"Sign in as alice@{SEED_DOMAIN} or bob@{SEED_DOMAIN}, password '{PASSWORD}'.")
    print(f"Alice and Bob's match id: {result['match_id']}")


if __name__ == "__main__":
    asyncio.run(main())
