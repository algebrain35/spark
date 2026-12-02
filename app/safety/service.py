from uuid import UUID

from app.db import db


async def is_blocked(a: UUID, b: UUID) -> bool:
    """True if either user has blocked the other."""
    return await db.fetchval(
        """
        SELECT EXISTS (
            SELECT 1 FROM blocks
            WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)
        )
        """,
        a, b,
    )
