"""
CartItem model for buyer-exclusive shopping cart.
Associated with buyer accounts with atomic quantity updates and cascading deletion.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class CartItem(db.Model):
    """Shopping cart item belonging exclusively to an authenticated buyer."""
    __tablename__ = 'cart_items'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey('users.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    product_id = db.Column(
        UUID(as_uuid=True),
        db.ForeignKey('products.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    quantity = db.Column(db.Integer, nullable=False, default=1)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    __table_args__ = (
        db.UniqueConstraint('buyer_id', 'product_id', name='uq_cart_items_buyer_product'),
    )

    buyer = db.relationship('User', backref=db.backref('cart_items', cascade='all, delete-orphan', lazy='dynamic'))
    product = db.relationship('Product', backref=db.backref('cart_items', cascade='all, delete-orphan', lazy='dynamic'))

    def to_dict(self) -> dict:
        prod = self.product
        price = float(prod.base_price or 0.0) if prod else 0.0
        artisan_name = prod.artisan.full_name if (prod and prod.artisan) else 'Master Artisan'
        artisan_id = str(prod.artisan_id) if (prod and prod.artisan_id) else None

        return {
            'id': str(self.id),
            'buyer_id': str(self.buyer_id),
            'product_id': str(self.product_id),
            'quantity': self.quantity,
            'unit_price': price,
            'subtotal': round(price * self.quantity, 2),
            'product': {
                'id': str(prod.id) if prod else str(self.product_id),
                'title': prod.title if prod else 'Handcrafted Item',
                'base_price': price,
                'image_url': prod.image_url if prod else None,
                'stock_quantity': prod.stock_quantity if prod else 0,
                'category_name': prod.category.name if (prod and prod.category) else 'Craft',
                'artisan': {
                    'id': artisan_id,
                    'full_name': artisan_name,
                }
            } if prod else None,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self) -> str:
        return f'<CartItem buyer_id={self.buyer_id} product_id={self.product_id} qty={self.quantity}>'
