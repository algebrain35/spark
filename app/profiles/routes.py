import asyncio
from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Path, Response, UploadFile, status
from pydantic import BaseModel, Field, field_validator, model_validator

from app import auth
from app.profiles import service

router = APIRouter(prefix="/profiles", tags=["profiles"])

Gender = Literal["woman", "man", "nonbinary"]
PROFILE_FIRST = "Create your profile first"


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=50)
    birth_date: date
    gender: Gender
    bio: str = Field(default="", max_length=500)       # spec section 4

    @field_validator("birth_date")
    @classmethod
    def at_least_18(cls, value: date) -> date:          # PRO-1
        if service.age_on(value) < 18:
            raise ValueError("You must be at least 18 to use Spark")
        return value


class PreferencesIn(BaseModel):
    min_age: int = Field(ge=18, le=99)
    max_age: int = Field(ge=18, le=99)
    max_distance_km: int = Field(ge=1, le=500)
    show_genders: list[Gender] = Field(min_length=1)

    @model_validator(mode="after")
    def min_not_above_max(self):                        # PRO-3
        if self.min_age > self.max_age:
            raise ValueError("min_age must not be above max_age")
        return self


class LocationIn(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    timezone: str = "UTC"                               # IANA name from the phone, e.g. America/Toronto

    @field_validator("timezone")
    @classmethod
    def known_timezone(cls, value: str) -> str:
        if not service.is_valid_timezone(value):
            raise ValueError("Unknown time zone")
        return value


@router.get("/me")
async def my_profile(user_id: UUID = Depends(auth.current_user_id)):
    profile = await service.get_profile(user_id)
    if profile is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No profile yet")
    return profile


@router.put("/me")
async def save_my_profile(body: ProfileIn, user_id: UUID = Depends(auth.current_user_id)):
    await service.save_profile(user_id, body.name.strip(), body.birth_date, body.gender, body.bio)
    return await service.get_profile(user_id)


@router.put("/me/preferences")
async def save_my_preferences(body: PreferencesIn, user_id: UUID = Depends(auth.current_user_id)):
    try:
        await service.save_preferences(user_id, body.min_age, body.max_age,
                                       body.max_distance_km, list(body.show_genders))
    except service.ProfileMissing:
        raise HTTPException(status.HTTP_409_CONFLICT, PROFILE_FIRST)
    return await service.get_profile(user_id)


@router.put("/me/location", status_code=status.HTTP_204_NO_CONTENT)
async def save_my_location(body: LocationIn, user_id: UUID = Depends(auth.current_user_id)):
    try:
        await service.save_location(user_id, body.latitude, body.longitude, body.timezone)
    except service.ProfileMissing:
        raise HTTPException(status.HTTP_409_CONFLICT, PROFILE_FIRST)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/me/photos", status_code=status.HTTP_201_CREATED)
async def upload_my_photo(file: UploadFile = File(...),
                          user_id: UUID = Depends(auth.current_user_id)):
    data = await file.read(service.MAX_PHOTO_BYTES + 1)     # never read more than the limit
    if len(data) > service.MAX_PHOTO_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Photo is too large (max 5 MB)")
    # Re-encoding drops metadata such as GPS; it is CPU work, so keep it off the event loop.
    cleaned = await asyncio.to_thread(service.clean_image, data)
    if cleaned is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Photos must be JPEG, PNG or WebP")
    try:
        await service.upload_photo(user_id, cleaned)
    except service.ProfileMissing:
        raise HTTPException(status.HTTP_409_CONFLICT, PROFILE_FIRST)
    except service.PhotoLimit:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can have at most 6 photos")
    return await service.get_profile(user_id)


class PhotoOrderIn(BaseModel):
    # The current slots, listed in the order you want them: [2, 0, 1] moves the
    # photo in slot 2 to the front. Every current slot must appear exactly once.
    order: list[int] = Field(min_length=1, max_length=service.MAX_PHOTOS)


@router.put("/me/photos/order")
async def reorder_my_photos(body: PhotoOrderIn, user_id: UUID = Depends(auth.current_user_id)):
    try:
        await service.reorder_photos(user_id, body.order)
    except service.BadPhotoOrder:
        raise HTTPException(422,
                            "List every current photo slot exactly once")
    return await service.get_profile(user_id)


@router.delete("/me/photos/{position}")
async def remove_my_photo(position: int = Path(ge=0, le=service.MAX_PHOTOS - 1),
                          user_id: UUID = Depends(auth.current_user_id)):
    try:
        await service.remove_photo(user_id, position)
    except service.PhotoMissing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo in that slot")
    return await service.get_profile(user_id)