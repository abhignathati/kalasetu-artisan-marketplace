"""
ArtisanProfile model representing craft attributes, geographical origin, and onboarding status.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class ArtisanProfile(db.Model):
    """
    Detailed profile information for registered artisans.
    Enforces a strict 1-to-1 relationship with the artisan's User account.
    """
    __tablename__ = 'artisan_profiles'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        unique=True,
        index=True
    )

    craft_type = db.Column(db.String(100), nullable=True)
    craft_category = db.Column(db.String(100), nullable=True)
    community_or_region = db.Column(db.String(150), nullable=True)

    state = db.Column(db.String(100), nullable=True)
    district = db.Column(db.String(100), nullable=True)
    village_or_town = db.Column(db.String(150), nullable=True)

    years_of_experience = db.Column(db.Integer, default=0, nullable=True)
    bio = db.Column(db.Text, nullable=True)

    voice_onboarding_completed = db.Column(db.Boolean, default=False)
    onboarding_completed = db.Column(db.Boolean, default=False)

    verification_status = db.Column(db.String(50), default='unverified', nullable=False)
    moderation_notes = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self) -> dict:
        """Serialize artisan profile details."""
        return {
            'id': str(self.id),
            'user_id': str(self.user_id),
            'craft_type': self.craft_type,
            'craft_category': self.craft_category,
            'community_or_region': self.community_or_region,
            'state': self.state,
            'district': self.district,
            'village_or_town': self.village_or_town,
            'years_of_experience': self.years_of_experience,
            'bio': self.bio,
            'voice_onboarding_completed': self.voice_onboarding_completed,
            'onboarding_completed': self.onboarding_completed,
            'verification_status': self.verification_status or 'unverified',
            'moderation_notes': self.moderation_notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<ArtisanProfile user_id={self.user_id} category={self.craft_category}>'
