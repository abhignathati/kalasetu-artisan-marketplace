import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from finguard.database import get_db
from finguard.schemas import LoginRequest, ProfileUpdate, RegisterRequest
from finguard.security import (
    create_access_token,
    get_current_user,
    hash_password,
    bearer_scheme,
    decode_access_token,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["authentication"])


def public_user(user: dict) -> dict:
    return {
        "id": user["_id"],
        "email": user["email"],
        "full_name": user["full_name"],
        "role": user["role"],
        "created_at": user["created_at"].isoformat(),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    payload: RegisterRequest, database: AsyncIOMotorDatabase = Depends(get_db)
):
    user = {
        "_id": str(uuid.uuid4()),
        "email": payload.email,
        "full_name": payload.full_name,
        "password_hash": hash_password(payload.password),
        "role": "user",
        "is_active": True,
        "created_at": datetime.now(timezone.utc),
        "updated_at": datetime.now(timezone.utc),
    }
    try:
        await database.users.insert_one(user)
    except DuplicateKeyError as error:
        raise HTTPException(status_code=409, detail="An account with this email exists.") from error
    response_user = public_user(user)
    return {"access_token": create_access_token(response_user), "token_type": "bearer", "user": response_user}


@router.post("/login")
async def login(
    payload: LoginRequest, database: AsyncIOMotorDatabase = Depends(get_db)
):
    user = await database.users.find_one({"email": payload.email, "is_active": True})
    if user is None or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    response_user = public_user(user)
    return {"access_token": create_access_token(response_user), "token_type": "bearer", "user": response_user}


@router.get("/me")
async def get_profile(user: dict = Depends(get_current_user)):
    return {"user": user}


@router.put("/me")
async def update_profile(
    payload: ProfileUpdate,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not updates:
        raise HTTPException(status_code=422, detail="Provide at least one profile field.")
    updates["updated_at"] = datetime.now(timezone.utc)
    try:
        await database.users.update_one({"_id": user["id"]}, {"$set": updates})
    except DuplicateKeyError as error:
        raise HTTPException(status_code=409, detail="An account with this email exists.") from error
    updated = await database.users.find_one({"_id": user["id"]})
    return {"user": public_user(updated)}


@router.post("/logout")
async def logout(
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
):
    payload = decode_access_token(credentials.credentials)
    await database.revoked_tokens.update_one(
        {"jti": payload["jti"]},
        {
            "$setOnInsert": {
                "jti": payload["jti"],
                "user_id": user["id"],
                "revoked_at": datetime.now(timezone.utc),
                "expires_at": datetime.fromtimestamp(payload["exp"], timezone.utc),
            }
        },
        upsert=True,
    )
    return {"message": "Session revoked."}
