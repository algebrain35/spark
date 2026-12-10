"""Safety module owns the blocks and reports tables. Ending a match changes the matches table, which swipes owns, so it goes through"""
from uuid import UUID
from app import profiles, swipes
from app.auth.service import delete_user, is_active_user
from app.db import db
class InvalidTarget(Exception):
    """Blocking or reporting yourself, or someone who doesn't exist."""
async def is_blocked(a: UUID, b: UUID) -> bool:
    return await db.fetchval(
        """
        SELECT EXISTS (
            SELECT 1 FROM blocks
            WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)
        )
        """,
        a, b,
    )
async def _check_target(user_id: UUID, target_id: UUID) -> None:
    if user_id == target_id or not await is_active_user(target_id):
        raise InvalidTarget()
async def block(blocker_id: UUID, blocked_id: UUID) -> None:
    await _check_target(blocker_id, blocked_id)
    async with db.acquire() as conn, conn.transaction():
        await conn.execute(
            "INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            blocker_id, blocked_id,
        )
        match_id = await swipes.end_match(conn, blocker_id, blocked_id)
    if match_id:
        await swipes.announce_unmatch(match_id, blocker_id, blocked_id)
async def report(reporter_id: UUID, reported_id: UUID, reason: str, details: str) -> UUID:
    await _check_target(reporter_id, reported_id)
    return await db.fetchval(
        "INSERT INTO reports (reporter_id, reported_id, reason, details) "
        "VALUES ($1, $2, $3, $4) RETURNING id",
        reporter_id, reported_id, reason, details,
    )
async def unmatch(user_id: UUID, match_id: UUID) -> bool:
    partner_id = await swipes.get_active_partner(match_id, user_id)
    if partner_id is None:
        return False
    async with db.acquire() as conn, conn.transaction():
        ended = await swipes.end_match(conn, user_id, partner_id)
    if ended is None:
        return False
    await swipes.announce_unmatch(ended, user_id, partner_id)
    return True
async def delete_account(user_id: UUID) -> None:
    open_matches = await swipes.list_matches(user_id)   # reads before the rows are deleted
    await delete_user(user_id)
    profiles.delete_photo_files(user_id)                  # the rows are gone; now the files
    for match in open_matches:
        await swipes.announce_unmatch(match["match_id"], user_id, match["user_id"])
