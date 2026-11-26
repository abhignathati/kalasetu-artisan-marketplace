"""
TokenBlocklist model for tracking revoked JWT tokens.
Provides server-side token revocation on logout.
"""
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class TokenBlocklist(db.Model):
    """
    Tracks revoked JWT identifiers (jti) to invalidate tokens before their natural expiry.
    """
    __tablename__ = 'jwt_blocklist'

    id = db.Column(db.Integer, primary_key=True)
    jti = db.Column(db.String(36), nullable=False, unique=True, index=True)
    token_type = db.Column(db.String(10), nullable=False)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=True)
    revoked_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False, index=True)

    def __repr__(self) -> str:
        return f'<TokenBlocklist jti={self.jti} type={self.token_type}>'
