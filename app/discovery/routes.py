from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app import auth
from app.discovery import service

router = APIRouter(prefix="/discovery", tags=["discovery"])


@router.get("/deck")
async def deck(
    user_id: UUID = Depends(auth.current_user_id),
    excluded_ids: list[UUID] | None = Query(default=None),
):
    """Up to 20 cards. Request again when 5 are left; cards already swiped won't come back."""
    try:
        return {"cards": await service.build_deck(user_id, excluded_ids)}
    except service.DeckUnavailable:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Create your profile and share your location first")
