import io
import re
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import ValidationError

from finguard.database import get_db
from finguard.schemas import TransactionInput
from finguard.security import get_current_user
from finguard.routes.analysis import analyze

router = APIRouter(prefix="/api/transactions", tags=["transactions"])
MAX_CSV_BYTES = 5 * 1024 * 1024


def _serialize(document: dict) -> dict:
    output = dict(document)
    output.pop("_id", None)
    for key in ("created_at", "updated_at"):
        if isinstance(output.get(key), datetime):
            output[key] = output[key].isoformat()
    return output


@router.get("")
async def list_transactions(
    risk_level: str | None = Query(default=None, pattern="^(LOW|MEDIUM|HIGH)$"),
    search: str | None = Query(default=None, max_length=100),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    sort_amount: str = Query(default="desc", pattern="^(asc|desc)$"),
    limit: int = Query(default=100, ge=1, le=500),
    skip: int = Query(default=0, ge=0),
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    query: dict = {"user_id": user["id"]}
    if risk_level:
        query["risk_level"] = risk_level
    if search:
        query["transaction_id"] = {"$regex": re.escape(search), "$options": "i"}
    if start_date or end_date:
        query["created_at"] = {}
        if start_date:
            query["created_at"]["$gte"] = start_date
        if end_date:
            query["created_at"]["$lte"] = end_date
    cursor = (
        database.transactions.find(query)
        .sort("amount", 1 if sort_amount == "asc" else -1)
        .skip(skip)
        .limit(limit)
    )
    documents = await cursor.to_list(length=limit)
    return {"items": [_serialize(document) for document in documents], "limit": limit, "skip": skip}


@router.get("/{transaction_id}")
async def get_transaction(
    transaction_id: str,
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    document = await database.transactions.find_one(
        {"transaction_id": transaction_id, "user_id": user["id"]}
    )
    if document is None:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    return _serialize(document)


@router.post("/upload", status_code=201)
async def upload_csv(
    file: UploadFile = File(...),
    user: dict = Depends(get_current_user),
    database: AsyncIOMotorDatabase = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=415, detail="Upload a .csv file.")
    content = await file.read(MAX_CSV_BYTES + 1)
    if len(content) > MAX_CSV_BYTES:
        raise HTTPException(status_code=413, detail="CSV uploads are limited to 5 MB.")
    try:
        frame = pd.read_csv(io.BytesIO(content))
    except (pd.errors.ParserError, UnicodeDecodeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=f"CSV could not be parsed: {error}") from error
    required = {"amount", "merchant", "location"}
    missing = required - set(frame.columns)
    if missing:
        raise HTTPException(
            status_code=422, detail=f"CSV is missing required columns: {', '.join(sorted(missing))}."
        )
    if frame.empty or len(frame) > 5000:
        raise HTTPException(status_code=422, detail="CSV must contain between 1 and 5,000 rows.")

    results = []
    for index, row in frame.iterrows():
        data = row.where(pd.notna(row), None).to_dict()
        try:
            transaction = TransactionInput.model_validate(data)
        except ValidationError as error:
            raise HTTPException(
                status_code=422, detail={"row": int(index) + 2, "errors": error.errors()}
            ) from error
        # Reuse the same authenticated analysis path to persist transactions and alerts.
        result = await analyze(transaction, user, database)
        results.append(result)
    return {"analyzed": len(results), "items": results}
