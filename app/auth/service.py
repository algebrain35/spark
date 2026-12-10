# app/auth/service.py
import asyncio
from uuid import UUID

from asyncpg import UniqueViolationError

from app.auth.security import hash_password, verify_password
from app.db import db

CREATE_USER = "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id"
SELECT_USER = """
SELECT id, password_hash FROM users
WHERE lower(email) = lower($1) AND deleted_at IS NULL
"""

_DUMMY_HASH = hash_password("not-a-real-password")

class EmailTaken(Exception):
    pass


async def create_user(email: str, password: str) -> UUID:
    """Insert the user and return their id. Raises EmailTaken if the email is in use."""
    hashed = await asyncio.to_thread(hash_password, password)
    try:
        return await db.fetchval(CREATE_USER, email.strip(), hashed)
    except UniqueViolationError:
        raise EmailTaken()


async def authenticate(email: str, password: str) -> UUID | None:
    """The user's id if email and password match an active account, otherwise None."""
    row = await db.fetchrow(SELECT_USER, email.strip())
    if row is None:
        await asyncio.to_thread(verify_password, _DUMMY_HASH, password)   # same ~50 ms as a real check
        return None

    ok = await asyncio.to_thread(verify_password, row["password_hash"], password)
    return row["id"] if ok else None


async def is_active_user(user_id: UUID) -> bool:
    """True if the account exists and isn't deleted. Other modules use this instead of reading users."""
    return await db.fetchval(
        "SELECT EXISTS (SELECT 1 FROM users WHERE id = $1 AND deleted_at IS NULL)", user_id
    )


async def delete_user(user_id: UUID) -> None:
    """Hard-delete the account (D9). Foreign keys cascade to profiles, photos, swipes,
    matches and messages; reports keep the row with reported_id set to NULL."""
    await db.execute("DELETE FROM users WHERE id = $1", user_id)
