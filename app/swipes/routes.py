from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app import auth
from app.swipes import service

router = APIRouter(tags=["swipes"])


class SwipeIn(BaseModel):
    target_id: UUID
    direction: Literal["like", "pass", "super_like"]


@router.post("/swipes")
async def swipe(body: SwipeIn, user_id: UUID = Depends(auth.current_user_id)):
    """Returns {"matched": bool, "match": {...} | null}. The app shows "It's a Match!" when matched."""
    try:
        return await service.record_swipe(user_id, body.target_id, body.direction)
    except service.InvalidTarget:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    except service.AlreadyMatched:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can't swipe on this person again")
    except service.LimitReached as e:
        # SWP-3: the app puts the card back in the deck and shows when the limit resets.
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            {"message": f"Daily {e.direction.replace('_', ' ')} limit reached",
             "resets_at": e.resets_at.isoformat()},
        )


@router.get("/matches")
async def my_matches(user_id: UUID = Depends(auth.current_user_id)):
    """Active matches, newest first, with each partner's name and first photo."""
    return await service.list_matches(user_id)
