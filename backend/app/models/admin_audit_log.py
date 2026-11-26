"""
AdminAuditLog model for immutable tracking of administrator actions.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import UUID, JSONB
from extensions import db


class AdminAuditLog(db.Model):
    """
    Audit log capturing administrative actions across users, artisans,
    catalogs, products, orders, and inquiries.
    """
    __tablename__ = 'admin_audit_logs'

    id = db.Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    admin_id = db.Column(UUID(as_uuid=True), db.ForeignKey('users.id', ondelete='SET NULL'), nullable=True, index=True)
    action_type = db.Column(db.String(100), nullable=False, index=True)
    target_entity_type = db.Column(db.String(50), nullable=False)
    target_entity_id = db.Column(db.String(100), nullable=True)
    description = db.Column(db.Text, nullable=False)
    action_metadata = db.Column('metadata', JSONB, default=dict, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)

    admin = db.relationship('User', foreign_keys=[admin_id], backref=db.backref('admin_audit_logs', lazy='dynamic'))

    def to_dict(self) -> dict:
        return {
            'id': str(self.id),
            'admin_id': str(self.admin_id) if self.admin_id else None,
            'admin_name': self.admin.full_name if self.admin else 'System / Unknown',
            'admin_email': self.admin.email if self.admin else None,
            'action_type': self.action_type,
            'target_entity_type': self.target_entity_type,
            'target_entity_id': str(self.target_entity_id) if self.target_entity_id else None,
            'description': self.description,
            'metadata': self.action_metadata or {},
            'created_at': self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self) -> str:
        return f'<AdminAuditLog action={self.action_type} entity={self.target_entity_type}:{self.target_entity_id}>'
