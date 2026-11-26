from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from motor.motor_asyncio import AsyncIOMotorDatabase

from finguard.database import get_db
from finguard.security import get_current_user
from finguard.services import fraud_detection

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard")
async def dashboard(
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    user_query = {"user_id": user["id"]}
    transactions = await database.transactions.find(
        user_query,
        {"_id": 0, "amount": 1, "risk_level": 1, "risk_score": 1, "created_at": 1},
    ).to_list(10000)
    levels = {level: 0 for level in ("LOW", "MEDIUM", "HIGH")}
    daily_volume: dict[str, int] = {}
    monthly_fraud: dict[str, int] = {}
    amount_sum = 0.0
    for item in transactions:
        levels[item["risk_level"]] = levels.get(item["risk_level"], 0) + 1
        amount_sum += float(item["amount"])
        day = item["created_at"].astimezone(timezone.utc).date().isoformat()
        daily_volume[day] = daily_volume.get(day, 0) + 1
        if item["risk_level"] == "HIGH":
            month = day[:7]
            monthly_fraud[month] = monthly_fraud.get(month, 0) + 1
    alerts = await database.fraud_alerts.find(user_query).sort("created_at", -1).limit(5).to_list(5)
    for alert in alerts:
        alert.pop("_id", None)
        alert["created_at"] = alert["created_at"].isoformat()
    count = len(transactions)
    return {
        "total_transactions": count,
        "total_analyzed_transactions": count,
        "high_risk_transactions": levels["HIGH"],
        "medium_risk_transactions": levels["MEDIUM"],
        "low_risk_transactions": levels["LOW"],
        "fraud_detection_rate": round(levels["HIGH"] / count, 4) if count else 0,
        "average_risk_score": round(
            sum(item["risk_score"] for item in transactions) / count, 2
        ) if count else 0,
        "total_amount": round(amount_sum, 2),
        "risk_distribution": [{"risk_level": key, "count": value} for key, value in levels.items()],
        "daily_transaction_volume": [
            {"date": key, "count": value}
            for key, value in sorted(daily_volume.items())[-30:]
        ],
        "monthly_fraud_trend": [
            {"month": key, "count": value}
            for key, value in sorted(monthly_fraud.items())[-12:]
        ],
        "recent_alerts": alerts,
    }


@router.get("/model/metrics")
async def model_metrics(user: dict = Depends(get_current_user)):
    try:
        fraud_detection.load_model()
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return fraud_detection.METRICS
