"""
Models package initialization.
Exports all active database models.
"""
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.token_blocklist import TokenBlocklist
from app.models.product import Product, Category, ProductCatalog, ProductImageEnhancement, ProductPricingAnalysis, MarketPriceBenchmark
from app.models.market_opportunity import MarketOpportunity, ProductMarketAnalysis, SavedArtisanOpportunity
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.notification import Notification
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.recommendation import BuyerPreference, ProductInteraction, RecommendationFeedback
from app.models.cart import CartItem
from app.models.admin_audit_log import AdminAuditLog
from extensions import db
from datetime import datetime, timezone


class SystemCheck(db.Model):
    """
    Lightweight model used to verify table creation and query execution.
    """
    __tablename__ = 'system_checks'

    id = db.Column(db.Integer, primary_key=True)
    check_name = db.Column(db.String(100), nullable=False)
    status = db.Column(db.String(50), nullable=False, default='healthy')
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            'id': self.id,
            'check_name': self.check_name,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


__all__ = [
    'User',
    'ArtisanProfile',
    'TokenBlocklist',
    'Product',
    'Category',
    'ProductCatalog',
    'ProductImageEnhancement',
    'ProductPricingAnalysis',
    'MarketPriceBenchmark',
    'MarketOpportunity',
    'ProductMarketAnalysis',
    'SavedArtisanOpportunity',
    'BuyerEnquiry',
    'EnquiryMessage',
    'EnquiryStatusHistory',
    'Notification',
    'Order',
    'OrderItem',
    'OrderStatusHistory',
    'BuyerPreference',
    'ProductInteraction',
    'RecommendationFeedback',
    'CartItem',
    'AdminAuditLog',
    'SystemCheck'
]
