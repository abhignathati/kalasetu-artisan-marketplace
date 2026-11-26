import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from finguard.database import get_db
from finguard.schemas import TransactionInput
from finguard.security import get_current_user
from finguard.services.fraud_detection import analyze_transaction

router = APIRouter(prefix="/api", tags=["analysis"])


@router.post("/analyze", status_code=201)
async def analyze(
    payload: TransactionInput,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    source = payload.model_dump()
    result = analyze_transaction(source)
    now = datetime.now(timezone.utc)
    transaction = {
        "_id": str(uuid.uuid4()),
        "transaction_id": payload.transaction_id or f"FNG-{uuid.uuid4().hex[:12].upper()}",
        "user_id": user["id"],
        **source,
        **result,
        "created_at": now,
        "updated_at": now,
    }
    try:
        await database.transactions.insert_one(transaction)
    except DuplicateKeyError as error:
        raise HTTPException(status_code=409, detail="Transaction ID already exists.") from error
    await database.analysis_history.insert_one(
        {
            "_id": str(uuid.uuid4()),
            "transaction_id": transaction["transaction_id"],
            "user_id": user["id"],
            "risk_score": result["risk_score"],
            "risk_level": result["risk_level"],
            "created_at": now,
        }
    )
    if result["risk_level"] == "HIGH":
        await database.fraud_alerts.insert_one(
            {
                "_id": str(uuid.uuid4()),
                "transaction_id": transaction["transaction_id"],
                "user_id": user["id"],
                "severity": "High",
                "status": "New",
                "details": "High-risk transaction requires human review.",
                "investigation_notes": "",
                "created_at": now,
                "updated_at": now,
            }
        )
    transaction["created_at"] = now.isoformat()
    transaction.pop("_id")
    return transaction
