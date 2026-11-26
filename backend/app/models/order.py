"""
Order models for customer purchases, status workflow, and line items.
Milestone 12: Order Management & Purchase Workflow.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, JSONB
from extensions import db


class Order(db.Model):
    """Customer purchase order representing an agreement between buyer and artisan."""
    __tablename__ = 'orders'

    VALID_STATUSES = (
        'placed',
        'confirmed',
        'processing',
        'ready_to_ship',
        'shipped',
        'delivered',
        'cancelled',
        'rejected'
    )

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    buyer_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='RESTRICT'), nullable=False, index=True)

    quantity = db.Column(db.Integer, nullable=False, default=1)
    unit_price = db.Column(db.Numeric(10, 2), nullable=False)
    total_amount = db.Column(db.Numeric(10, 2), nullable=False)
    status = db.Column(db.String(50), nullable=False, default='placed', index=True)
    shipping_address = db.Column(JSONB, nullable=False, default=dict)
    buyer_notes = db.Column(db.Text, nullable=True)
    artisan_notes = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    buyer = db.relationship('User', foreign_keys=[buyer_id], lazy='select')
    artisan = db.relationship('User', foreign_keys=[artisan_id], lazy='select')
    product = db.relationship('Product', foreign_keys=[product_id], lazy='select')

    items = db.relationship(
        'OrderItem',
        backref='order',
        cascade='all, delete-orphan',
        order_by='OrderItem.created_at.asc()',
        lazy='select'
    )
    status_history = db.relationship(
        'OrderStatusHistory',
        backref='order',
        cascade='all, delete-orphan',
        order_by='OrderStatusHistory.created_at.asc()',
        lazy='select'
    )

    def to_dict(self, include_history: bool = True) -> dict:
        product_data = None
        if self.product:
            product_data = {
                'id': str(self.product.id),
                'title': self.product.title,
                'image_url': self.product.image_url,
                'category_name': self.product.category.name if self.product.category else None,
                'stock_quantity': self.product.stock_quantity,
            }

        artisan_data = None
        if self.artisan:
            prof = self.artisan.artisan_profile
            artisan_data = {
                'id': str(self.artisan.id),
                'full_name': self.artisan.full_name,
                'craft_category': prof.craft_category if prof else None,
                'state': prof.state if prof else None,
                'district': prof.district if prof else None,
            }

        buyer_data = None
        if self.buyer:
            buyer_data = {
                'id': str(self.buyer.id),
                'full_name': self.buyer.full_name,
                'email': self.buyer.email,
                'phone_number': self.buyer.phone_number,
            }

        data = {
            'id': str(self.id),
            'buyer_id': str(self.buyer_id),
            'artisan_id': str(self.artisan_id),
            'product_id': str(self.product_id),
            'quantity': self.quantity,
            'unit_price': float(self.unit_price) if self.unit_price is not None else 0.0,
            'total_amount': float(self.total_amount) if self.total_amount is not None else 0.0,
            'status': self.status,
            'shipping_address': self.shipping_address or {},
            'buyer_notes': self.buyer_notes,
            'artisan_notes': self.artisan_notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'product': product_data,
            'artisan': artisan_data,
            'buyer': buyer_data,
            'items': [item.to_dict() for item in self.items],
        }

        if include_history:
            data['status_history'] = [h.to_dict() for h in self.status_history]

        return data


class OrderItem(db.Model):
    """Line item for an order."""
    __tablename__ = 'order_items'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = db.Column(UUID(as_uuid=True), db.ForeignKey('orders.id', ondelete='CASCADE'), nullable=False, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='RESTRICT'), nullable=False, index=True)
    quantity = db.Column(db.Integer, nullable=False, default=1)
    unit_price = db.Column(db.Numeric(10, 2), nullable=False)
    total_price = db.Column(db.Numeric(10, 2), nullable=False)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    product = db.relationship('Product', foreign_keys=[product_id], lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'order_id': str(self.order_id),
            'product_id': str(self.product_id),
            'product_title': self.product.title if self.product else 'Craft Item',
            'quantity': self.quantity,
            'unit_price': float(self.unit_price) if self.unit_price is not None else 0.0,
            'total_price': float(self.total_price) if self.total_price is not None else 0.0,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class OrderStatusHistory(db.Model):
    """Audit log of status changes across an order's lifecycle."""
    __tablename__ = 'order_status_history'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    order_id = db.Column(UUID(as_uuid=True), db.ForeignKey('orders.id', ondelete='CASCADE'), nullable=False, index=True)
    changed_by_user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    old_status = db.Column(db.String(50), nullable=True)
    new_status = db.Column(db.String(50), nullable=False)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    changed_by = db.relationship('User', foreign_keys=[changed_by_user_id], lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'order_id': str(self.order_id),
            'changed_by_user_id': str(self.changed_by_user_id) if self.changed_by_user_id else None,
            'changed_by_name': self.changed_by.full_name if self.changed_by else 'System',
            'old_status': self.old_status,
            'new_status': self.new_status,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
