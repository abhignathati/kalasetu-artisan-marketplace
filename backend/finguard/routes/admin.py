import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel, Field

from finguard.database import get_db
from finguard.security import require_admin

router = APIRouter(prefix="/api/admin", tags=["administration"])


class UserAdminUpdate(BaseModel):
    role: str | None = Field(default=None, pattern="^(user|admin)$")
    is_active: bool | None = None


@router.get("/overview")
async def overview(
    admin: dict = Depends(require_admin),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    return {
        "registered_users": await database.users.count_documents({}),
        "active_users": await database.users.count_documents({"is_active": True}),
        "total_transactions": await database.transactions.count_documents({}),
        "open_alerts": await database.fraud_alerts.count_documents(
            {"status": {"$ne": "Resolved"}}
        ),
    }


@router.get("/users")
async def list_users(
    search: str | None = Query(default=None, max_length=100),
    admin: dict = Depends(require_admin),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {}
    if search:
        query["email"] = {"$regex": re.escape(search), "$options": "i"}
    users = await database.users.find(
        query, {"password_hash": 0}
    ).sort("created_at", -1).limit(500).to_list(500)
    for user in users:
        user["id"] = user.pop("_id")
        for date_key in ("created_at", "updated_at"):
            if isinstance(user.get(date_key), datetime):
                user[date_key] = user[date_key].isoformat()
    return {"items": users}


@router.get("/transactions")
async def list_all_transactions(
    limit: int = Query(default=100, ge=1, le=500),
    skip: int = Query(default=0, ge=0),
    admin: dict = Depends(require_admin),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    cursor = (
        database.transactions.find({}, {"_id": 0})
        .sort("created_at", -1)
        .skip(skip)
        .limit(limit)
    )
    transactions = await cursor.to_list(length=limit)
    for transaction in transactions:
        if isinstance(transaction.get("created_at"), datetime):
            transaction["created_at"] = transaction["created_at"].isoformat()
    return {"items": transactions}


@router.patch("/users/{user_id}")
async def update_user(
    user_id: str,
    payload: UserAdminUpdate,
    admin: dict = Depends(require_admin),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    updates = payload.model_dump(exclude_unset=True, exclude_none=True)
    if not updates:
        raise HTTPException(status_code=422, detail="Provide role or is_active to update.")
    if user_id == admin["id"] and (updates.get("role") != "admin" or updates.get("is_active") is False):
        raise HTTPException(status_code=400, detail="You cannot remove your own administrator access.")
    updates["updated_at"] = datetime.now(timezone.utc)
    result = await database.users.update_one({"_id": user_id}, {"$set": updates})
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"message": "User updated."}
