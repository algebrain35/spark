from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.auth import current_user_id
from app.discovery.service import get_deck

router = APIRouter(prefix="/discovery", tags=["discovery"])


@router.get("/deck")
async def discovery_deck(
    user_id: UUID = Depends(current_user_id),
    excluded_ids: list[UUID] | None = Query(default=None),
):
    return await get_deck(user_id, excluded_ids)