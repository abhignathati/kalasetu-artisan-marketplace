from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class RegisterRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    email: str = Field(min_length=5, max_length=254)
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        normalized = value.lower()
        if normalized.count("@") != 1 or "." not in normalized.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required.")
        return normalized


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        return value.strip().lower()


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: str | None = Field(default=None, min_length=5, max_length=254)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.lower()
        if normalized.count("@") != 1 or "." not in normalized.rsplit("@", 1)[-1]:
            raise ValueError("A valid email address is required.")
        return normalized


class TransactionInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    transaction_id: str | None = Field(default=None, min_length=1, max_length=100)
    amount: float = Field(gt=0, le=1_000_000_000)
    merchant: str = Field(min_length=1, max_length=160)
    location: str = Field(min_length=1, max_length=160)
    beneficiary_status: Literal["known", "new", "unknown"] = "unknown"
    unusual_time: bool = False


class AlertUpdate(BaseModel):
    status: Literal["New", "Under Investigation", "Resolved"]
    investigation_notes: str = Field(default="", max_length=4000)


class DateRange(BaseModel):
    start_date: datetime | None = None
    end_date: datetime | None = None
