import csv
import io
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from motor.motor_asyncio import AsyncIOMotorDatabase
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

from finguard.database import get_db
from finguard.security import get_current_user

router = APIRouter(prefix="/api/reports", tags=["reports"])


async def _date_filter(start_date: datetime | None, end_date: datetime | None) -> dict:
    created = {}
    if start_date:
        created["$gte"] = start_date
    if end_date:
        created["$lte"] = end_date
    return {"created_at": created} if created else {}


@router.get("/transactions.csv")
async def transaction_csv(
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"user_id": user["id"], **await _date_filter(start_date, end_date)}
    transactions = await database.transactions.find(query, {"_id": 0}).sort("created_at", -1).to_list(10000)
    output = io.StringIO()
    fields = [
        "transaction_id", "amount", "merchant", "location", "beneficiary_status",
        "unusual_time", "risk_score", "risk_level", "fraud_probability", "created_at",
    ]
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    for item in transactions:
        writer.writerow(item)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="finguard-transactions.csv"'},
    )


@router.get("/alerts.csv")
async def alert_csv(
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"user_id": user["id"], **await _date_filter(start_date, end_date)}
    alerts = await database.fraud_alerts.find(query, {"_id": 0}).sort("created_at", -1).to_list(10000)
    output = io.StringIO()
    fields = ["transaction_id", "severity", "status", "details", "investigation_notes", "created_at"]
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    writer.writerows(alerts)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="finguard-alerts.csv"'},
    )


@router.get("/summary.pdf")
async def summary_pdf(
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query = {"user_id": user["id"], **await _date_filter(start_date, end_date)}
    transactions = await database.transactions.find(
        query, {"risk_level": 1, "risk_score": 1, "amount": 1}
    ).to_list(10000)
    levels = {key: 0 for key in ("LOW", "MEDIUM", "HIGH")}
    for transaction in transactions:
        levels[transaction["risk_level"]] += 1
    output = io.BytesIO()
    document = canvas.Canvas(output, pagesize=letter)
    document.setTitle("FinGuard Risk Summary")
    document.setFont("Helvetica-Bold", 18)
    document.drawString(54, 744, "FinGuard Risk Summary")
    document.setFont("Helvetica", 11)
    document.drawString(54, 716, f"Report generated: {datetime.now().astimezone().isoformat(timespec='minutes')}")
    document.drawString(54, 696, f"Transactions analyzed: {len(transactions)}")
    document.drawString(54, 676, f"Total amount: ${sum(item['amount'] for item in transactions):,.2f}")
    document.drawString(54, 656, f"Average risk score: {sum(item['risk_score'] for item in transactions) / len(transactions):.2f}" if transactions else "Average risk score: 0")
    for index, key in enumerate(levels):
        document.drawString(54, 626 - index * 20, f"{key} risk: {levels[key]}")
    document.save()
    output.seek(0)
    return StreamingResponse(
        output,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="finguard-risk-summary.pdf"'},
    )
