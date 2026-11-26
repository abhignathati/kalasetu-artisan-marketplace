"""
Product, Category, and ProductCatalog models for artisan handmade inventory.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, ARRAY, JSONB
from extensions import db


class Category(db.Model):
    """Craft classifications (e.g. Handloom, Pottery, Woodcraft)."""
    __tablename__ = 'categories'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    products = db.relationship('Product', backref='category', lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class Product(db.Model):
    """Handmade artisan product listing."""
    __tablename__ = 'products'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    category_id = db.Column(db.Integer, db.ForeignKey('categories.id', ondelete='SET NULL'), nullable=True, index=True)

    title = db.Column(db.String(255), nullable=False)
    story = db.Column(db.Text, nullable=True)
    description = db.Column(db.Text, nullable=True)
    dimensions = db.Column(db.String(100), nullable=True)
    materials = db.Column(ARRAY(db.String), nullable=True)
    base_price = db.Column(db.Numeric(10, 2), nullable=True)
    suggested_market_price = db.Column(db.Numeric(10, 2), nullable=True)
    currency = db.Column(db.String(10), default='INR')
    stock_quantity = db.Column(db.Integer, default=1)
    status = db.Column(db.String(50), default='draft', index=True)
    image_url = db.Column(db.String(500), nullable=True)
    original_image_url = db.Column(db.String(500), nullable=True)
    enhanced_image_url = db.Column(db.String(500), nullable=True)
    image_enhancement_status = db.Column(db.String(50), default='none')
    voice_description = db.Column(db.Text, nullable=True)
    description_language = db.Column(db.String(10), default='en', index=True)

    highlights = db.Column(ARRAY(db.String), nullable=True)
    tags = db.Column(ARRAY(db.String), nullable=True)
    market_price_insights = db.Column(db.Text, nullable=True)
    moderation_notes = db.Column(db.Text, nullable=True)
    is_demo = db.Column(db.Boolean, default=False, nullable=False, index=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    artisan = db.relationship('User', backref=db.backref('products', lazy='dynamic', cascade='all, delete-orphan', passive_deletes=True))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'artisan_id': str(self.artisan_id),
            'category_id': self.category_id,
            'category_name': self.category.name if self.category else 'Uncategorized',
            'title': self.title,
            'story': self.story,
            'description': self.description,
            'dimensions': self.dimensions,
            'materials': self.materials or [],
            'base_price': float(self.base_price) if self.base_price is not None else 0.0,
            'suggested_market_price': float(self.suggested_market_price) if self.suggested_market_price is not None else None,
            'currency': self.currency or 'INR',
            'stock_quantity': self.stock_quantity if self.stock_quantity is not None else 1,
            'status': self.status or 'draft',
            'image_url': self.image_url,
            'original_image_url': self.original_image_url,
            'enhanced_image_url': self.enhanced_image_url,
            'image_enhancement_status': self.image_enhancement_status or 'none',
            'voice_description': self.voice_description,
            'description_language': self.description_language or 'en',
            'highlights': self.highlights or [],
            'tags': self.tags or [],
            'market_price_insights': self.market_price_insights,
            'moderation_notes': self.moderation_notes,
            'is_demo': bool(self.is_demo),
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<Product {self.title} ({self.status})>'


class ProductCatalog(db.Model):
    """AI-generated smart e-commerce product catalog."""
    __tablename__ = 'product_catalogs'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=False, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)

    title = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    story = db.Column(db.Text, nullable=True)
    craft_category = db.Column(db.String(100), nullable=True)
    materials = db.Column(ARRAY(db.String), nullable=True)
    dimensions = db.Column(db.String(100), nullable=True)
    suggested_price = db.Column(db.Numeric(10, 2), nullable=True)
    highlights = db.Column(ARRAY(db.String), nullable=True)
    tags = db.Column(ARRAY(db.String), nullable=True)
    market_price_insights = db.Column(db.Text, nullable=True)
    language = db.Column(db.String(10), default='en')
    status = db.Column(db.String(50), default='draft', index=True)
    raw_ai_response = db.Column(JSONB, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', backref=db.backref('catalogs', lazy='dynamic', cascade='all, delete-orphan', passive_deletes=True))
    artisan = db.relationship('User', backref=db.backref('catalogs', lazy='dynamic', cascade='all, delete-orphan', passive_deletes=True))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'product_id': str(self.product_id),
            'artisan_id': str(self.artisan_id),
            'title': self.title,
            'description': self.description,
            'story': self.story,
            'craft_category': self.craft_category,
            'materials': self.materials or [],
            'dimensions': self.dimensions,
            'suggested_price': float(self.suggested_price) if self.suggested_price is not None else None,
            'highlights': self.highlights or [],
            'tags': self.tags or [],
            'market_price_insights': self.market_price_insights,
            'language': self.language or 'en',
            'status': self.status or 'draft',
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<ProductCatalog product_id={self.product_id} lang={self.language} status={self.status}>'


class ProductImageEnhancement(db.Model):
    """Tracks original vs AI-enhanced photographs and comparison states for products."""
    __tablename__ = 'product_image_enhancements'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=True, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)

    original_image_url = db.Column(db.String(500), nullable=False)
    enhanced_image_url = db.Column(db.String(500), nullable=False)
    enhancement_preset = db.Column(db.String(50), default='balanced')
    enhancement_status = db.Column(db.String(50), default='enhanced', index=True)
    applied_options = db.Column(JSONB, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', backref=db.backref('enhancements', lazy='dynamic', cascade='all, delete-orphan'))
    artisan = db.relationship('User', backref=db.backref('image_enhancements', lazy='dynamic'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'product_id': str(self.product_id) if self.product_id else None,
            'artisan_id': str(self.artisan_id),
            'original_image_url': self.original_image_url,
            'enhanced_image_url': self.enhanced_image_url,
            'enhancement_preset': self.enhancement_preset or 'balanced',
            'enhancement_status': self.enhancement_status or 'enhanced',
            'applied_options': self.applied_options or {},
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<ProductImageEnhancement id={self.id} status={self.enhancement_status}>'


class ProductPricingAnalysis(db.Model):
    """Stores cost breakdown, market comparable evidence, and fair price recommendations."""
    __tablename__ = 'product_pricing_analyses'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=False, unique=True, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)

    # Cost inputs
    material_cost = db.Column(db.Numeric(10, 2), default=0.0)
    labor_hours = db.Column(db.Numeric(6, 2), default=0.0)
    hourly_rate = db.Column(db.Numeric(10, 2), default=100.0)
    packaging_cost = db.Column(db.Numeric(10, 2), default=0.0)
    other_cost = db.Column(db.Numeric(10, 2), default=0.0)
    desired_margin_percent = db.Column(db.Numeric(5, 2), default=25.0)

    # Calculated cost-plus baseline
    total_production_cost = db.Column(db.Numeric(10, 2), default=0.0)
    calculated_fair_price = db.Column(db.Numeric(10, 2), default=0.0)

    # Market evidence statistics
    market_min_price = db.Column(db.Numeric(10, 2), nullable=True)
    market_avg_price = db.Column(db.Numeric(10, 2), nullable=True)
    market_max_price = db.Column(db.Numeric(10, 2), nullable=True)
    market_sample_count = db.Column(db.Integer, default=0)
    confidence_level = db.Column(db.String(30), default='medium')

    # Suggested & confirmed
    suggested_min_price = db.Column(db.Numeric(10, 2), nullable=True)
    suggested_max_price = db.Column(db.Numeric(10, 2), nullable=True)
    suggested_price = db.Column(db.Numeric(10, 2), nullable=True)
    confirmed_price = db.Column(db.Numeric(10, 2), nullable=True)

    price_breakdown = db.Column(JSONB, nullable=True)
    ai_explanation = db.Column(db.Text, nullable=True)
    ai_explanation_language = db.Column(db.String(10), default='en')

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', backref=db.backref('pricing_analysis', uselist=False, cascade='all, delete-orphan'))
    artisan = db.relationship('User', backref=db.backref('pricing_analyses', lazy='dynamic'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'product_id': str(self.product_id),
            'artisan_id': str(self.artisan_id),
            'material_cost': float(self.material_cost) if self.material_cost is not None else 0.0,
            'labor_hours': float(self.labor_hours) if self.labor_hours is not None else 0.0,
            'hourly_rate': float(self.hourly_rate) if self.hourly_rate is not None else 0.0,
            'packaging_cost': float(self.packaging_cost) if self.packaging_cost is not None else 0.0,
            'other_cost': float(self.other_cost) if self.other_cost is not None else 0.0,
            'desired_margin_percent': float(self.desired_margin_percent) if self.desired_margin_percent is not None else 0.0,
            'total_production_cost': float(self.total_production_cost) if self.total_production_cost is not None else 0.0,
            'calculated_fair_price': float(self.calculated_fair_price) if self.calculated_fair_price is not None else 0.0,
            'market_min_price': float(self.market_min_price) if self.market_min_price is not None else None,
            'market_avg_price': float(self.market_avg_price) if self.market_avg_price is not None else None,
            'market_max_price': float(self.market_max_price) if self.market_max_price is not None else None,
            'market_sample_count': self.market_sample_count or 0,
            'confidence_level': self.confidence_level or 'medium',
            'suggested_min_price': float(self.suggested_min_price) if self.suggested_min_price is not None else None,
            'suggested_max_price': float(self.suggested_max_price) if self.suggested_max_price is not None else None,
            'suggested_price': float(self.suggested_price) if self.suggested_price is not None else None,
            'confirmed_price': float(self.confirmed_price) if self.confirmed_price is not None else None,
            'price_breakdown': self.price_breakdown or {},
            'ai_explanation': self.ai_explanation,
            'ai_explanation_language': self.ai_explanation_language or 'en',
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<ProductPricingAnalysis product_id={self.product_id} suggested={self.suggested_price}>'


class MarketPriceBenchmark(db.Model):
    """Verified market comparable listing or artisan manual observation."""
    __tablename__ = 'market_price_benchmarks'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='CASCADE'), nullable=True, index=True)
    pricing_analysis_id = db.Column(UUID(as_uuid=True), db.ForeignKey('product_pricing_analyses.id', ondelete='CASCADE'), nullable=True)

    source_name = db.Column(db.String(150), nullable=False)
    comparable_title = db.Column(db.String(255), nullable=False)
    category_name = db.Column(db.String(100), nullable=True, index=True)
    craft_type = db.Column(db.String(100), nullable=True, index=True)
    observed_price = db.Column(db.Numeric(10, 2), nullable=False)
    currency = db.Column(db.String(10), default='INR')
    region = db.Column(db.String(100), nullable=True)
    source_url = db.Column(db.String(500), nullable=True)
    is_verified = db.Column(db.Boolean, default=True)
    is_artisan_entry = db.Column(db.Boolean, default=False)
    retrieval_date = db.Column(db.Date, default=lambda: datetime.now(timezone.utc).date())
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', backref=db.backref('market_benchmarks', lazy='dynamic', cascade='all, delete-orphan'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'product_id': str(self.product_id) if self.product_id else None,
            'pricing_analysis_id': str(self.pricing_analysis_id) if self.pricing_analysis_id else None,
            'source_name': self.source_name,
            'comparable_title': self.comparable_title,
            'category_name': self.category_name,
            'craft_type': self.craft_type,
            'observed_price': float(self.observed_price),
            'currency': self.currency or 'INR',
            'region': self.region,
            'source_url': self.source_url,
            'is_verified': self.is_verified,
            'is_artisan_entry': self.is_artisan_entry,
            'retrieval_date': self.retrieval_date.isoformat() if self.retrieval_date else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f'<MarketPriceBenchmark {self.comparable_title} ₹{self.observed_price}>'


