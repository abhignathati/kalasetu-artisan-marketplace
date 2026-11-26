"""
Market Opportunity, Product Market Analysis, and Saved Artisan Opportunity models.
Milestone 9: Market Opportunities & Insights.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, ARRAY, JSONB
from extensions import db


class MarketOpportunity(db.Model):
    """
    Canonical repository of verified handicraft & handloom exhibitions,
    craft melas, state emporiums, tourist markets, and digital linkage channels.
    """
    __tablename__ = 'market_opportunities'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = db.Column(db.String(255), nullable=False)
    opportunity_type = db.Column(db.String(50), nullable=False, index=True)  # 'exhibition_fair', 'state_emporium', 'tourist_market', 'online_marketplace', 'cooperative_channel'
    category_name = db.Column(db.String(100), nullable=True, index=True)   # e.g. 'Handloom & Textiles', 'Pottery & Ceramics', 'All Crafts'
    craft_types = db.Column(ARRAY(db.String), nullable=True)               # e.g. ['Pochampally Ikat Silk', 'Mangalagiri Cotton']
    location = db.Column(db.String(200), nullable=False)                   # e.g. 'Faridabad, Haryana', 'Hyderabad, Telangana'
    state_or_region = db.Column(db.String(100), nullable=False, index=True) # e.g. 'Telangana', 'Delhi NCR', 'Pan-India'
    organizer_or_source = db.Column(db.String(200), nullable=False)
    source_url = db.Column(db.String(500), nullable=True)
    description = db.Column(db.Text, nullable=False)
    target_customer_segments = db.Column(ARRAY(db.String), nullable=True)
    seasonal_timing = db.Column(db.String(150), nullable=True)             # e.g. 'October - February (Festive Season)'
    price_tier = db.Column(db.String(50), default='all')                   # 'budget', 'mid_range', 'premium', 'all'
    is_verified = db.Column(db.Boolean, default=True)
    is_active = db.Column(db.Boolean, default=True)
    evidence_notes = db.Column(db.Text, nullable=True)
    last_verified_date = db.Column(db.Date, default=lambda: datetime.now(timezone.utc).date())
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'title': self.title,
            'opportunity_type': self.opportunity_type,
            'category_name': self.category_name,
            'craft_types': self.craft_types or [],
            'location': self.location,
            'state_or_region': self.state_or_region,
            'organizer_or_source': self.organizer_or_source,
            'source_url': self.source_url,
            'description': self.description,
            'target_customer_segments': self.target_customer_segments or [],
            'seasonal_timing': self.seasonal_timing,
            'price_tier': self.price_tier or 'all',
            'is_verified': self.is_verified,
            'is_active': self.is_active,
            'evidence_notes': self.evidence_notes,
            'last_verified_date': self.last_verified_date.isoformat() if self.last_verified_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<MarketOpportunity {self.title} ({self.opportunity_type}) in {self.location}>'


class ProductMarketAnalysis(db.Model):
    """
    Stores calculated market opportunities, customer segment matching,
    demand indicators, and AI recommendations for an artisan's product.
    """
    __tablename__ = 'product_market_analyses'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=True, unique=True, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)

    recommended_opportunity_ids = db.Column(ARRAY(UUID(as_uuid=True)), default=list)
    customer_segments = db.Column(JSONB, default=list)
    demand_indicators = db.Column(JSONB, default=dict)
    competition_indicators = db.Column(JSONB, default=dict)
    regional_insights = db.Column(JSONB, default=dict)
    seasonal_insights = db.Column(JSONB, default=dict)

    confidence_level = db.Column(db.String(30), default='medium')  # 'high', 'medium', 'low', 'insufficient_data'
    confidence_reason = db.Column(db.Text, nullable=True)

    ai_recommendations = db.Column(db.Text, nullable=True)
    ai_recommendations_language = db.Column(db.String(10), default='en')

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', backref=db.backref('market_analysis', uselist=False, cascade='all, delete-orphan'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'product_id': str(self.product_id) if self.product_id else None,
            'artisan_id': str(self.artisan_id),
            'recommended_opportunity_ids': [str(oid) for oid in (self.recommended_opportunity_ids or [])],
            'customer_segments': self.customer_segments or [],
            'demand_indicators': self.demand_indicators or {},
            'competition_indicators': self.competition_indicators or {},
            'regional_insights': self.regional_insights or {},
            'seasonal_insights': self.seasonal_insights or {},
            'confidence_level': self.confidence_level or 'medium',
            'confidence_reason': self.confidence_reason,
            'ai_recommendations': self.ai_recommendations,
            'ai_recommendations_language': self.ai_recommendations_language or 'en',
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<ProductMarketAnalysis product_id={self.product_id} confidence={self.confidence_level}>'


class SavedArtisanOpportunity(db.Model):
    """
    Artisan bookmarks and tracked market opportunities.
    """
    __tablename__ = 'saved_artisan_opportunities'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    opportunity_id = db.Column(UUID(as_uuid=True), db.ForeignKey('market_opportunities.id', ondelete='CASCADE'), nullable=False, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='SET NULL'), nullable=True)

    status = db.Column(db.String(50), default='saved')  # 'saved', 'explored', 'applied', 'completed'
    notes = db.Column(db.Text, nullable=True)

    saved_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    opportunity = db.relationship('MarketOpportunity', lazy='joined')

    __table_args__ = (
        db.UniqueConstraint('artisan_id', 'opportunity_id', name='uq_artisan_saved_opp'),
    )

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'artisan_id': str(self.artisan_id),
            'opportunity_id': str(self.opportunity_id),
            'product_id': str(self.product_id) if self.product_id else None,
            'status': self.status,
            'notes': self.notes,
            'saved_at': self.saved_at.isoformat() if self.saved_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'opportunity': self.opportunity.to_dict() if self.opportunity else None,
        }

    def __repr__(self) -> str:
        return f'<SavedArtisanOpportunity artisan={self.artisan_id} opp={self.opportunity_id} status={self.status}>'
