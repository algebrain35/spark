from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from app import auth
from app.safety import service
router = APIRouter(tags=["safety"])
USER_NOT_FOUND = "User not found"
class UserIn(BaseModel):
    user_id: UUID
ReportReason = Literal["spam", "harassment", "fake profile", "inappropriate message", "other"]
class ReportIn(BaseModel):
    user_id: UUID
    reason: ReportReason
    details: str = Field(default="", max_length=1000)

@router.post("/blocks", status_code=status.HTTP_204_NO_CONTENT)
async def block_user(body: UserIn, user_id: UUID = Depends(auth.current_user_id)):
    try:
        await service.block(user_id, body.user_id)
    except service.InvalidTarget:
        raise HTTPException(status.HTTP_404_NOT_FOUND, USER_NOT_FOUND)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
@router.post("/reports", status_code=status.HTTP_201_CREATED)
async def report_user(body: ReportIn, user_id: UUID = Depends(auth.current_user_id)):
    try:
        report_id = await service.report(user_id, body.user_id, body.reason, body.details.strip())
    except service.InvalidTarget:
        raise HTTPException(status.HTTP_404_NOT_FOUND, USER_NOT_FOUND)
    return {"report_id": report_id}
@router.post("/matches/{match_id}/unmatch", status_code=status.HTTP_204_NO_CONTENT)
async def unmatch(match_id: UUID, user_id: UUID = Depends(auth.current_user_id)):
    if not await service.unmatch(user_id, match_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Match not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
@router.delete("/account", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_account(user_id: UUID = Depends(auth.current_user_id)):
    await service.delete_account(user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
