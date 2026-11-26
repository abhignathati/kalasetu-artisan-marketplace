"""
User model representing authenticated actors: artisans, buyers, and administrators.
"""
import uuid
from datetime import datetime, timezone
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class User(db.Model):
    """
    User entity for identity, credentials, and role-based permissions.
    """
    __tablename__ = 'users'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    phone_number = db.Column(db.String(20), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(50), nullable=False, default='artisan')
    full_name = db.Column(db.String(150), nullable=False)
    preferred_language = db.Column(db.String(20), default='en')
    is_active = db.Column(db.Boolean, default=True, nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # 1-to-1 relationship with ArtisanProfile (only populated when role == 'artisan')
    artisan_profile = db.relationship(
        'ArtisanProfile',
        backref=db.backref('user', lazy='joined'),
        uselist=False,
        cascade='all, delete-orphan'
    )

    def set_password(self, password: str) -> None:
        """Hash and store the user's password using Werkzeug security utilities."""
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        """Verify the password against the stored password hash."""
        return check_password_hash(self.password_hash, password)

    def to_dict(self, include_profile: bool = True) -> dict:
        """
        Serialize user details safely.
        NEVER includes password_hash or sensitive security tokens.
        """
        data = {
            'id': str(self.id),
            'email': self.email,
            'phone_number': self.phone_number,
            'role': self.role,
            'full_name': self.full_name,
            'preferred_language': self.preferred_language or 'en',
            'is_active': self.is_active if self.is_active is not None else True,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_profile and self.role == 'artisan' and self.artisan_profile:
            data['artisan_profile'] = self.artisan_profile.to_dict()
        return data

    def __repr__(self) -> str:
        return f'<User {self.email} ({self.role})>'
