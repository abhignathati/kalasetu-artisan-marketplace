"""
Notification model for in-app alerts (enquiries, replies, status changes).
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class Notification(db.Model):
    """In-app alert for artisans and buyers."""
    __tablename__ = 'notifications'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    enquiry_id = db.Column(UUID(as_uuid=True), db.ForeignKey('buyer_enquiries.id', ondelete='CASCADE'), nullable=True, index=True)
    order_id = db.Column(UUID(as_uuid=True), db.ForeignKey('orders.id', ondelete='CASCADE'), nullable=True, index=True)
    type = db.Column(db.String(50), nullable=False)  # 'new_enquiry', 'new_reply', 'status_changed', 'new_order', 'order_status_updated'
    title = db.Column(db.String(255), nullable=False)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user = db.relationship('User', foreign_keys=[user_id], lazy='select')
    enquiry = db.relationship('BuyerEnquiry', foreign_keys=[enquiry_id], lazy='select')
    order = db.relationship('Order', foreign_keys=[order_id], lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'user_id': str(self.user_id),
            'enquiry_id': str(self.enquiry_id) if self.enquiry_id else None,
            'order_id': str(self.order_id) if self.order_id else None,
            'type': self.type,
            'title': self.title,
            'message': self.message,
            'is_read': bool(self.is_read),
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
