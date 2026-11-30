from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, EmailStr, Field

from app.auth import service
from app.auth.security import create_token

router = APIRouter(prefix="/auth", tags=["auth"])


class SignUp(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class SignIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)     # no minimum: see below


class TokenOut(BaseModel):
    token: str
    user_id: UUID


@router.post("/signup", status_code=status.HTTP_201_CREATED, response_model=TokenOut)
async def signup(body: SignUp):
    try:
        user_id = await service.create_user(body.email, body.password)
    except service.EmailTaken:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    return TokenOut(token=create_token(user_id), user_id=user_id)


@router.post("/signin", response_model=TokenOut)
async def signin(body: SignIn):
    user_id = await service.authenticate(body.email, body.password)
    if user_id is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return TokenOut(token=create_token(user_id), user_id=user_id)