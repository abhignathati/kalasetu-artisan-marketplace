from fastapi import HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorDatabase


async def get_db(request: Request) -> AsyncIOMotorDatabase:
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise HTTPException(
            status_code=503,
            detail="FinGuard database is unavailable. Configure and start MongoDB.",
        )
    return database

