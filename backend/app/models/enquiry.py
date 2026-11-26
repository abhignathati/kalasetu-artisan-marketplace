"""
BuyerEnquiry model for artisan customer enquiries and custom commission requests,
along with EnquiryMessage for multi-turn conversations and EnquiryStatusHistory.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID
from extensions import db


class BuyerEnquiry(db.Model):
    """Direct customer enquiries received by artisans."""
    __tablename__ = 'buyer_enquiries'

    VALID_STATUSES = ('pending', 'new', 'responded', 'in_discussion', 'accepted', 'rejected', 'closed')

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    artisan_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    product_id = db.Column(UUID(as_uuid=True), db.ForeignKey('products.id', ondelete='SET NULL'), nullable=True)
    buyer_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)

    subject = db.Column(db.String(255), nullable=True)
    buyer_name = db.Column(db.String(150), nullable=True)
    buyer_email = db.Column(db.String(255), nullable=True)
    buyer_phone = db.Column(db.String(20), nullable=True)
    message = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(50), default='pending', index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationships
    messages = db.relationship(
        'EnquiryMessage',
        backref='enquiry',
        cascade='all, delete-orphan',
        order_by='EnquiryMessage.created_at.asc()',
        lazy='select'
    )
    status_history = db.relationship(
        'EnquiryStatusHistory',
        backref='enquiry',
        cascade='all, delete-orphan',
        order_by='EnquiryStatusHistory.created_at.asc()',
        lazy='select'
    )
    product = db.relationship('Product', foreign_keys=[product_id], lazy='select')
    artisan = db.relationship('User', foreign_keys=[artisan_id], lazy='select')
    buyer = db.relationship('User', foreign_keys=[buyer_id], lazy='select')

    def to_dict(self, include_messages: bool = False, current_user_id: str = None) -> dict:
        unread_count = 0
        if current_user_id:
            unread_count = sum(
                1 for m in self.messages
                if str(m.recipient_id) == str(current_user_id) and not m.is_read
            )

        latest_msg = self.messages[-1].to_dict() if self.messages else None

        # Build safe product preview
        product_data = None
        if self.product:
            price_val = float(self.product.base_price) if self.product.base_price is not None else None
            product_data = {
                'id': str(self.product.id),
                'title': self.product.title,
                'image_url': self.product.image_url,
                'price': price_val,
                'base_price': price_val,
                'category_name': self.product.category.name if self.product.category else None,
            }

        # Build safe artisan preview
        artisan_data = None
        if self.artisan:
            profile = self.artisan.artisan_profile
            artisan_data = {
                'id': str(self.artisan.id),
                'full_name': self.artisan.full_name,
                'state': profile.state if profile else None,
                'district': profile.district if profile else None,
                'craft_category': profile.craft_category if profile else None,
            }

        # Build safe buyer preview
        buyer_display_name = self.buyer_name or (self.buyer.full_name if self.buyer else 'Buyer')
        buyer_data = {
            'id': str(self.buyer_id) if self.buyer_id else None,
            'full_name': buyer_display_name,
            'email': self.buyer_email or (self.buyer.email if self.buyer else None),
            'phone_number': self.buyer_phone,
        }

        data = {
            'id': str(self.id),
            'artisan_id': str(self.artisan_id),
            'product_id': str(self.product_id) if self.product_id else None,
            'buyer_id': str(self.buyer_id) if self.buyer_id else None,
            'subject': self.subject or (f"Inquiry for {self.product.title}" if self.product else "Craft Inquiry"),
            'buyer_name': self.buyer_name,
            'buyer_email': self.buyer_email,
            'buyer_phone': self.buyer_phone,
            'message': self.message,
            'status': self.status,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'updated_at': self.updated_at.isoformat() if self.updated_at else None,
            'product': product_data,
            'artisan': artisan_data,
            'buyer': buyer_data,
            'unread_messages_count': unread_count,
            'latest_message': latest_msg,
        }

        if include_messages:
            data['messages'] = [m.to_dict() for m in self.messages]
            data['status_history'] = [h.to_dict() for h in self.status_history]

        return data


class EnquiryMessage(db.Model):
    """Conversation thread message between buyer and artisan."""
    __tablename__ = 'enquiry_messages'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    enquiry_id = db.Column(UUID(as_uuid=True), db.ForeignKey('buyer_enquiries.id', ondelete='CASCADE'), nullable=False, index=True)
    sender_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    sender_role = db.Column(db.String(20), nullable=False)  # 'buyer', 'artisan', 'admin'
    recipient_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    message = db.Column(db.Text, nullable=False)
    is_read = db.Column(db.Boolean, default=False, index=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    sender = db.relationship('User', foreign_keys=[sender_id], lazy='select')
    recipient = db.relationship('User', foreign_keys=[recipient_id], lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'enquiry_id': str(self.enquiry_id),
            'sender_id': str(self.sender_id),
            'sender_role': self.sender_role,
            'sender_name': self.sender.full_name if self.sender else 'User',
            'recipient_id': str(self.recipient_id),
            'message': self.message,
            'is_read': bool(self.is_read),
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }


class EnquiryStatusHistory(db.Model):
    """Audit log of status changes on an enquiry."""
    __tablename__ = 'enquiry_status_history'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    enquiry_id = db.Column(UUID(as_uuid=True), db.ForeignKey('buyer_enquiries.id', ondelete='CASCADE'), nullable=False, index=True)
    changed_by_user_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True)
    old_status = db.Column(db.String(50), nullable=True)
    new_status = db.Column(db.String(50), nullable=False)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    changed_by = db.relationship('User', foreign_keys=[changed_by_user_id], lazy='select')

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'enquiry_id': str(self.enquiry_id),
            'changed_by_user_id': str(self.changed_by_user_id) if self.changed_by_user_id else None,
            'changed_by_name': self.changed_by.full_name if self.changed_by else 'System',
            'old_status': self.old_status,
            'new_status': self.new_status,
            'notes': self.notes,
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }
