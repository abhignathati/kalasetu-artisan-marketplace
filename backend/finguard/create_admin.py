import asyncio
import getpass
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo.errors import DuplicateKeyError

from finguard.security import hash_password

load_dotenv(Path(__file__).with_name(".env"))


async def main():
    email = input("Admin email: ").strip().lower()
    full_name = input("Admin name: ").strip()
    password = getpass.getpass("Admin password (8-72 characters): ")
    if not 8 <= len(password.encode("utf-8")) <= 72:
        raise ValueError("Password must contain 8 to 72 UTF-8 bytes.")
    client = AsyncIOMotorClient(
        os.getenv("FINGUARD_MONGO_URI", "mongodb://localhost:27017"),
        serverSelectionTimeoutMS=3000,
    )
    try:
        database = client[os.getenv("FINGUARD_MONGO_DATABASE", "finguard")]
        await database.admin.command("ping")
        await database.users.create_index("email", unique=True)
        await database.users.insert_one(
            {
                "_id": str(uuid.uuid4()),
                "email": email,
                "full_name": full_name,
                "password_hash": hash_password(password),
                "role": "admin",
                "is_active": True,
                "created_at": datetime.now(timezone.utc),
                "updated_at": datetime.now(timezone.utc),
            }
        )
    except DuplicateKeyError as error:
        raise ValueError(f"An account for {email} already exists.") from error
    finally:
        client.close()
    print(f"Administrator account created for {email}.")


if __name__ == "__main__":
    asyncio.run(main())
