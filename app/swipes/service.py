"""
Swipes module: owns the swipes and matches tables (spec section 6).
Other modules call these functions; they never query those tables.
"""

import json
import logging
from datetime import datetime
from uuid import UUID

from app import profiles, safety
from app.auth.service import is_active_user
from app.db import db
from app.events import MATCH_CREATED, MATCH_UNMATCHED
from app.redis_client import r

log = logging.getLogger("spark.swipes")

DAILY_LIMITS = {"like": 100, "super_like": 1}          # D14; passes are unlimited


class InvalidTarget(Exception):
    """Swiping on yourself, a missing or deleted user, or someone blocked either way."""


class AlreadyMatched(Exception):
    """The pair was matched and then unmatched: they never see each other again (spec section 6).
    An *active* match is not an error: re-sending the swipe that made it just returns
    matched=true again, so offline swipe queues can resend safely (D15)."""


class LimitReached(Exception):
    def __init__(self, direction: str, resets_at: datetime):
        super().__init__(direction)
        self.direction = direction
        self.resets_at = resets_at


# ----------------------------------------------------------------------------- chat uses these

GET_PARTNER = """
    SELECT user_a, user_b
    FROM matches
    WHERE id = $1
    AND unmatched_at IS NULL
    AND (user_a = $2 OR user_b = $2)
"""


async def get_active_partner(match_id: UUID, user_id: UUID) -> UUID | None:
    """
    Return the other person's id if `user_id` is in this match and it hasn't been
    unmatched. Return None otherwise.

    Chat relies on blocking ALSO unmatching, so this single check covers blocks.
    """
    row = await db.fetchrow(GET_PARTNER, match_id, user_id)
    if not row:
        return None
    return row["user_a"] if row["user_b"] == user_id else row["user_b"]


async def publish_match_unmatched(match_id: UUID, user_a: UUID, user_b: UUID) -> None:
    """
    Call AFTER the unmatch transaction commits (from unmatch, and from block via safety).
    Publishes a plain fact about matches. Turning it into a chat frame is chat's job.
    """
    await r.publish(MATCH_UNMATCHED, json.dumps({
        "match_id": str(match_id),
        "user_a": str(user_a),
        "user_b": str(user_b),
    }))


# ----------------------------------------------------------------------------- swiping

async def end_match(user_id: UUID, other_id: UUID) -> UUID | None:
    """Safety calls this for unmatch, blocking and account deletion. Returns the match id, or none if they weren't matched."""
    user_a, user_b = sorted((user_id, other_id))
    match_id = await db.fetchval(
        "UPDATE matches SET unmatched_at = now() "
        "WHERE user_a = $1 AND user_b = $2 AND unmatched_at IS NULL RETURNING id",
        user_a, user_b,
    )
    if match_id is not None:
        try:
            await publish_match_unmatched(match_id, user_a, user_b)
        except Exception:
            log.exception("could not publish match.unmatched for %s", match_id)
    return match_id

async def _check_limit(swiper_id: UUID, direction: str) -> None:
    """D8 + D14: count today's likes and Super Likes in the swiper's own time zone."""
    if direction not in DAILY_LIMITS:
        return
    tz = await profiles.get_timezone(swiper_id)
    row = await db.fetchrow(
        """
        SELECT count(*) FILTER (WHERE direction = $3::swipe_direction) AS used,
               (date_trunc('day', now() AT TIME ZONE $2) + interval '1 day') AT TIME ZONE $2 AS resets_at
        FROM swipes
        WHERE swiper_id = $1
          AND created_at >= date_trunc('day', now() AT TIME ZONE $2) AT TIME ZONE $2
        """,
        swiper_id, tz, direction,
    )
    if row["used"] >= DAILY_LIMITS[direction]:
        raise LimitReached(direction, row["resets_at"])


async def record_swipe(swiper_id: UUID, target_id: UUID, direction: str) -> dict:
    """
    POST /swipes write path (spec section 6). Returns {"matched": bool, "match": {...} | None}.
    Sending the same swipe twice is harmless: the second returns the same result (D5, D15).
    """
    # 1. Check the request.
    if swiper_id == target_id or not await is_active_user(target_id):
        raise InvalidTarget()
    if await safety.is_blocked(swiper_id, target_id):
        raise InvalidTarget()
    user_a, user_b = sorted((swiper_id, target_id))      # lower id first (D6)
    if await db.fetchval(
        "SELECT EXISTS (SELECT 1 FROM matches WHERE user_a = $1 AND user_b = $2 AND unmatched_at IS NOT NULL)",
        user_a, user_b,
    ):
        raise AlreadyMatched()

    # 2. Daily limits. Known gap: two requests at the same instant could both pass at 99.
    await _check_limit(swiper_id, direction)

    created = None
    async with db.acquire() as conn, conn.transaction():
        # 3. Lock the pair so simultaneous mutual likes can't both miss each other (D16).
        await conn.execute("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", f"{user_a}:{user_b}")

        # 4. Save the swipe. An existing row is only replaced if it's a pass older than 30 days (D7).
        saved = await conn.fetchval(
            """
            INSERT INTO swipes (swiper_id, swiped_id, direction)
            VALUES ($1, $2, $3::swipe_direction)
            ON CONFLICT (swiper_id, swiped_id) DO UPDATE
                SET direction = EXCLUDED.direction, created_at = now()
                WHERE swipes.direction = 'pass' AND swipes.created_at < now() - interval '30 days'
            RETURNING true
            """,
            swiper_id, target_id, direction,
        )

        # 5-6. A new like or Super Like that's mutual creates the match.
        if saved and direction != "pass":
            mutual = await conn.fetchval(
                "SELECT EXISTS (SELECT 1 FROM swipes WHERE swiper_id = $1 AND swiped_id = $2 "
                "AND direction <> 'pass')",
                target_id, swiper_id,
            )
            if mutual:
                created = await conn.fetchrow(
                    "INSERT INTO matches (user_a, user_b) VALUES ($1, $2) "
                    "ON CONFLICT (user_a, user_b) DO NOTHING RETURNING id, created_at",
                    user_a, user_b,
                )

        match = created or await conn.fetchrow(
            "SELECT id, created_at FROM matches WHERE user_a = $1 AND user_b = $2 AND unmatched_at IS NULL",
            user_a, user_b,
        )

    # 7. After commit: tell the worker so it can send push notifications.
    if created:
        await _publish_match_created(created["id"], user_a, user_b)

    if match is None:
        return {"matched": False, "match": None}
    return {"matched": True,
            "match": {"match_id": match["id"], "user_id": target_id, "created_at": match["created_at"]}}


async def _publish_match_created(match_id: UUID, user_a: UUID, user_b: UUID) -> None:
    # Known gap (spec section 6): if Redis is down the event is lost; the match is still saved.
    try:
        await r.publish(MATCH_CREATED, json.dumps(
            {"match_id": str(match_id), "user_a": str(user_a), "user_b": str(user_b)}))
    except Exception:
        log.exception("could not publish match.created for %s", match_id)


# ----------------------------------------------------------------------------- matches tab

async def list_matches(user_id: UUID) -> list[dict]:
    rows = await db.fetch(
        """
        SELECT id, created_at, CASE WHEN user_a = $1 THEN user_b ELSE user_a END AS partner_id
        FROM matches
        WHERE (user_a = $1 OR user_b = $1) AND unmatched_at IS NULL
        ORDER BY created_at DESC
        """,
        user_id,
    )
    people = await profiles.get_summaries([row["partner_id"] for row in rows])
    return [
        {
            "match_id": row["id"],
            "user_id": row["partner_id"],
            "name": people.get(row["partner_id"], {}).get("name"),
            "photo": people.get(row["partner_id"], {}).get("photo"),
            "created_at": row["created_at"],
        }
        for row in rows
    ]

async def delete_user(user_id: UUID) -> None:
    await db.execute("DELETE FROM users WHERE id = $1", user_id)

