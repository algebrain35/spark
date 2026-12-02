from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth.security import user_id_from_token

_bearer = HTTPBearer(auto_error=False)


async def current_user_id(creds: HTTPAuthorizationCredentials | None = Depends(_bearer)) -> UUID:
    user_id = user_id_from_token(creds.credentials) if creds else None
    if user_id is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or missing token",
                            headers={"WWW-Authenticate": "Bearer"})
    return user_id
