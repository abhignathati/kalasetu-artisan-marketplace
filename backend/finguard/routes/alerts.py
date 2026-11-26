from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from motor.motor_asyncio import AsyncIOMotorDatabase

from finguard.database import get_db
from finguard.schemas import AlertUpdate
from finguard.security import get_current_user, require_admin

router = APIRouter(prefix="/api/alerts", tags=["alerts"])


@router.get("")
async def list_alerts(
    status_filter: str | None = Query(
        default=None, alias="status", pattern="^(New|Under Investigation|Resolved)$"
    ),
    severity: str | None = Query(default=None, pattern="^(Low|Medium|High|Critical)$"),
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {} if user["role"] == "admin" else {"user_id": user["id"]}
    if status_filter:
        query["status"] = status_filter
    if severity:
        query["severity"] = severity
    documents = await database.fraud_alerts.find(query).sort("created_at", -1).limit(500).to_list(500)
    for document in documents:
        document.pop("_id", None)
        if isinstance(document.get("created_at"), datetime):
            document["created_at"] = document["created_at"].isoformat()
        if isinstance(document.get("updated_at"), datetime):
            document["updated_at"] = document["updated_at"].isoformat()
    return {"items": documents}


@router.patch("/{alert_id}")
async def update_alert(
    alert_id: str,
    payload: AlertUpdate,
    admin: dict = Depends(require_admin),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    result = await database.fraud_alerts.update_one(
        {"_id": alert_id},
        {
            "$set": {
                "status": payload.status,
                "investigation_notes": payload.investigation_notes,
                "updated_at": datetime.now().astimezone(),
                "reviewed_by": admin["id"],
            }
        },
    )
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Alert not found.")
    return {"message": "Alert updated."}
