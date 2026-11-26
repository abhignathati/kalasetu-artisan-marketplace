"""
Recommendation and matching models for buyer preferences, interaction tracking, and feedback.
Milestone 13: Intelligent Buyer-Artisan Matching & Recommendation System.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, JSONB
from extensions import db


class BuyerPreference(db.Model):
    """Explicit and inferred buyer preferences for personalized matching."""
    __tablename__ = 'buyer_preferences'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        unique=True,
        index=True
    )

    preferred_categories = db.Column(JSONB, nullable=False, default=list)
    preferred_craft_types = db.Column(JSONB, nullable=False, default=list)
    preferred_states = db.Column(JSONB, nullable=False, default=list)
    preferred_languages = db.Column(JSONB, nullable=False, default=lambda: ['en'])
    min_price = db.Column(db.Numeric(10, 2), nullable=True)
    max_price = db.Column(db.Numeric(10, 2), nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    buyer = db.relationship('User', backref=db.backref('preferences', uselist=False, cascade='all, delete-orphan'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'buyer_id': str(self.buyer_id),
            'preferred_categories': self.preferred_categories or [],
            'preferred_craft_types': self.preferred_craft_types or [],
            'preferred_states': self.preferred_states or [],
            'preferred_languages': self.preferred_languages or ['en'],
            'min_price': float(self.min_price) if self.min_price is not None else None,
            'max_price': float(self.max_price) if self.max_price is not None else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<BuyerPreference buyer_id={self.buyer_id}>'


class ProductInteraction(db.Model):
    """Tracks buyer interactions (views, clicks, inquiries, orders) for implicit learning."""
    __tablename__ = 'product_interactions'

    VALID_TYPES = ('view', 'click', 'inquire', 'order', 'favourite', 'dismiss')

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=True, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=False, index=True)
    interaction_type = db.Column(db.String(50), nullable=False, index=True)
    interaction_metadata = db.Column('metadata', JSONB, default=dict)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)

    user = db.relationship('User', backref=db.backref('product_interactions', lazy='dynamic'))
    product = db.relationship('Product', backref=db.backref('interactions', lazy='dynamic'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'user_id': str(self.user_id) if self.user_id else None,
            'product_id': str(self.product_id),
            'interaction_type': self.interaction_type,
            'metadata': self.interaction_metadata or {},
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class RecommendationFeedback(db.Model):
    """Buyer feedback on product or artisan recommendations (favourite, dismissed, relevant, not_relevant)."""
    __tablename__ = 'recommendation_feedback'

    VALID_FEEDBACK = ('relevant', 'not_relevant', 'dismissed', 'favourite')

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=True, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=True, index=True)
    feedback_type = db.Column(db.String(50), nullable=False, index=True)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    buyer = db.relationship('User', foreign_keys=[buyer_id], backref=db.backref('recommendation_feedback', lazy='dynamic'))
    product = db.relationship('Product', foreign_keys=[product_id], backref=db.backref('recommendation_feedback', lazy='dynamic'))
    artisan = db.relationship('User', foreign_keys=[artisan_id], backref=db.backref('artisan_recommendation_feedback', lazy='dynamic'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'buyer_id': str(self.buyer_id),
            'product_id': str(self.product_id) if self.product_id else None,
            'artisan_id': str(self.artisan_id) if self.artisan_id else None,
            'feedback_type': self.feedback_type,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
