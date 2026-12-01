"""
PARTIAL: only the pieces of the swipes service that the chat module depends on.
Merge these into your real swipes service.
"""

import json
from uuid import UUID

from app.events import MATCH_UNMATCHED
from app.redis_client import r
from db import db

GET_PARTNER = """
    SELECT user_a, user_b
    FROM matches
    WHERE match_id = $1
    AND unmatched_at IS NOT NULL
"""

async def get_active_partner(match_id: UUID, user_id: UUID) -> UUID | None:
    """
    Return the other person's id if `user_id` is in this match and it hasn't been
    unmatched. Return None otherwise.

    Chat relies on blocking ALSO unmatching, so this single check covers blocks.
    """

    row = await db.fetchrow(GET_PARTNER, match_id)

    if not row:
        return None
    
    user_a, user_b = row["user_a"], row["user_b"]

    return user_a if user_b == user_id else user_b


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
