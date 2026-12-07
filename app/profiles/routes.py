from datetime import date
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Path, Response, UploadFile, status
from pydantic import BaseModel, Field, field_validator, model_validator
from app import auth
from app.profiles import service, storage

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

# for photos
Position = Path(ge=0, le=service.MAX_PHOTOS - 1)
@router.post("/me/photos")
async def upload_photo(file: UploadFile, user_id: UUID = Depends(auth.current_user_id)):
    """Sends one photo in a field called "file". It goes after the user's last photo and returns the updated profile."""
    data = await file.read(storage.MAX_BYTES + 1)
    if len(data) > storage.MAX_BYTES:
        raise HTTPException(413, "Error: Photos must be 5 MB or smaller")
    extension = storage.image_type(data)
    if extension is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Error: Photos must be JPEG, PNG or WebP")
    try:
        await service.add_photo(user_id, data, extension)
    except service.ProfileMissing:
        raise HTTPException(status.HTTP_409_CONFLICT, PROFILE_FIRST)
    except service.TooManyPhotos:
        raise HTTPException(status.HTTP_409_CONFLICT, f"You can have up to {service.MAX_PHOTOS} photos")
    return await service.get_profile(user_id)

@router.delete("/me/photos/{position}")
async def delete_photo(position: int = Position, user_id: UUID = Depends(auth.current_user_id)):
    """returns the updated profile."""
    try:
        await service.delete_photo(user_id, position)
    except service.PhotoMissing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo is at that position")
    return await service.get_profile(user_id)

@router.put("/me/photos/{position}/main")
async def make_main_photo(position: int = Position, user_id: UUID = Depends(auth.current_user_id)):
    """returns the updated profile."""
    try:
        await service.make_main_photo(user_id, position)
    except service.PhotoMissing:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo is at that position")
    return await service.get_profile(user_id)

