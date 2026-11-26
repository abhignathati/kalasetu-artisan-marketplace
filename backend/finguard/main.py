import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import PyMongoError

load_dotenv(Path(__file__).with_name(".env"))

from finguard.routes import admin, alerts, analysis, auth, dashboard, reports, transactions

logger = logging.getLogger("finguard")


def create_app(database=None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        client = None
        if app.state.database is None:
            client = AsyncIOMotorClient(
                os.getenv("FINGUARD_MONGO_URI", "mongodb://localhost:27017"),
                serverSelectionTimeoutMS=3000,
            )
            try:
                await client.admin.command("ping")
                database_name = os.getenv("FINGUARD_MONGO_DATABASE", "finguard")
                app.state.database = client[database_name]
                await app.state.database.users.create_index("email", unique=True)
                await app.state.database.transactions.create_index(
                    [("user_id", 1), ("transaction_id", 1)], unique=True
                )
                await app.state.database.transactions.create_index(
                    [("user_id", 1), ("created_at", -1)]
                )
                await app.state.database.fraud_alerts.create_index(
                    [("user_id", 1), ("status", 1), ("created_at", -1)]
                )
                await app.state.database.analysis_history.create_index(
                    [("user_id", 1), ("created_at", -1)]
                )
                await app.state.database.revoked_tokens.create_index(
                    "expires_at", expireAfterSeconds=0
                )
            except PyMongoError:
                logger.exception("FinGuard could not connect to MongoDB; database APIs are unavailable.")
                app.state.database = None
        try:
            yield
        finally:
            if client is not None:
                client.close()

    app = FastAPI(
        title="FinGuard API",
        description="Financial transaction risk analysis and investigation API.",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.state.database = database
    app.include_router(auth.router)
    app.include_router(analysis.router)
    app.include_router(transactions.router)
    app.include_router(alerts.router)
    app.include_router(dashboard.router)
    app.include_router(admin.router)
    app.include_router(reports.router)

    @app.get("/api/health")
    async def health():
        return {"service": "finguard-api", "status": "ok"}

    @app.get("/api/health/ready")
    async def readiness(request: Request):
        if request.app.state.database is None:
            raise HTTPException(status_code=503, detail="MongoDB is unavailable.")
        return {"service": "finguard-api", "database": "connected"}

    return app


app = create_app()
