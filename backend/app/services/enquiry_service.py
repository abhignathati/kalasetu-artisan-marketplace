"""
Enquiry service implementing buyer enquiries, artisan inbox, conversation messaging,
status lifecycle workflows, and in-app notifications.
"""
from datetime import datetime, timezone
from extensions import db
from app.models.user import User
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.notification import Notification
from app.models.product import Product
from app.utils.validators import is_valid_uuid


class EnquiryService:
    """Core business logic for Buyer-Artisan communication and enquiries."""

    STATUS_DISPLAY_MAP = {
        'pending': 'Pending',
        'new': 'Pending',
        'responded': 'Responded',
        'in_discussion': 'In Discussion',
        'accepted': 'Accepted',
        'rejected': 'Rejected',
        'closed': 'Closed',
    }

    ALLOWED_STATUSES = {'pending', 'new', 'responded', 'in_discussion', 'accepted', 'rejected', 'closed'}

    @classmethod
    def get_buyer_enquiries(cls, buyer_id: str, params: dict = None) -> tuple[dict, int]:
        """
        Retrieves all enquiries submitted by the authenticated buyer.
        Supports filtering by status, sorting (newest/oldest), and pagination.
        """
        params = params or {}
        query = BuyerEnquiry.query.filter_by(buyer_id=buyer_id)

        # Status filter
        status = (params.get('status') or '').strip().lower().replace(' ', '_')
        if status and status in cls.ALLOWED_STATUSES:
            if status == 'pending':
                query = query.filter(BuyerEnquiry.status.in_(['pending', 'new']))
            else:
                query = query.filter(BuyerEnquiry.status == status)

        # Sort
        sort = (params.get('sort') or 'newest').strip().lower()
        if sort == 'oldest':
            query = query.order_by(BuyerEnquiry.created_at.asc())
        else:
            query = query.order_by(BuyerEnquiry.created_at.desc())

        # Pagination
        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(50, max(1, int(params.get('per_page', 10))))
        except (ValueError, TypeError):
            per_page = 10

        total = query.count()
        enquiries = query.offset((page - 1) * per_page).limit(per_page).all()
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(enquiries),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'enquiries': [e.to_dict(include_messages=False, current_user_id=buyer_id) for e in enquiries]
        }, 200

    @classmethod
    def get_artisan_enquiries(cls, artisan_id: str, params: dict = None) -> tuple[dict, int]:
        """
        Retrieves all enquiries received by the authenticated artisan for their crafts.
        Enforces multi-tenant isolation.
        """
        params = params or {}
        query = BuyerEnquiry.query.filter_by(artisan_id=artisan_id)

        # Status filter
        status = (params.get('status') or '').strip().lower().replace(' ', '_')
        if status and status in cls.ALLOWED_STATUSES:
            if status == 'pending':
                query = query.filter(BuyerEnquiry.status.in_(['pending', 'new']))
            else:
                query = query.filter(BuyerEnquiry.status == status)

        # Sort
        sort = (params.get('sort') or 'newest').strip().lower()
        if sort == 'oldest':
            query = query.order_by(BuyerEnquiry.created_at.asc())
        else:
            query = query.order_by(BuyerEnquiry.created_at.desc())

        # Pagination
        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(50, max(1, int(params.get('per_page', 10))))
        except (ValueError, TypeError):
            per_page = 10

        total = query.count()
        enquiries = query.offset((page - 1) * per_page).limit(per_page).all()
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(enquiries),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'enquiries': [e.to_dict(include_messages=False, current_user_id=artisan_id) for e in enquiries]
        }, 200

    @classmethod
    def get_enquiry_details(cls, enquiry_id: str, user_id: str, role: str) -> tuple[dict, int]:
        """
        Retrieves full enquiry details, status history, and conversation messages.
        Enforces strict ownership access control.
        Automatically marks incoming messages as read for the requesting party.
        """
        if not is_valid_uuid(enquiry_id):
            return {'status': 'error', 'message': 'Invalid enquiry ID format.'}, 400

        enquiry = db.session.get(BuyerEnquiry, enquiry_id)
        if not enquiry:
            return {'status': 'error', 'message': 'Enquiry not found.'}, 404

        is_artisan = str(enquiry.artisan_id) == str(user_id)
        is_buyer = str(enquiry.buyer_id) == str(user_id) if enquiry.buyer_id else False

        if not (is_artisan or is_buyer or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to view this enquiry.'}, 403

        # Mark unread messages sent to this user as read
        unread_msgs = EnquiryMessage.query.filter_by(
            enquiry_id=enquiry.id,
            recipient_id=user_id,
            is_read=False
        ).all()
        if unread_msgs:
            for m in unread_msgs:
                m.is_read = True
            try:
                db.session.commit()
            except Exception:
                db.session.rollback()

        return {
            'status': 'success',
            'enquiry': enquiry.to_dict(include_messages=True, current_user_id=user_id)
        }, 200

    @classmethod
    def get_enquiry_messages(cls, enquiry_id: str, user_id: str, role: str) -> tuple[dict, int]:
        """Retrieves chronological messages for an enquiry."""
        if not is_valid_uuid(enquiry_id):
            return {'status': 'error', 'message': 'Invalid enquiry ID format.'}, 400

        enquiry = db.session.get(BuyerEnquiry, enquiry_id)
        if not enquiry:
            return {'status': 'error', 'message': 'Enquiry not found.'}, 404

        is_artisan = str(enquiry.artisan_id) == str(user_id)
        is_buyer = str(enquiry.buyer_id) == str(user_id) if enquiry.buyer_id else False

        if not (is_artisan or is_buyer or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to view this conversation.'}, 403

        # Mark unread messages sent to user as read
        unread_msgs = EnquiryMessage.query.filter_by(
            enquiry_id=enquiry.id,
            recipient_id=user_id,
            is_read=False
        ).all()
        if unread_msgs:
            for m in unread_msgs:
                m.is_read = True
            try:
                db.session.commit()
            except Exception:
                db.session.rollback()

        messages = EnquiryMessage.query.filter_by(enquiry_id=enquiry.id)\
            .order_by(EnquiryMessage.created_at.asc()).all()

        return {
            'status': 'success',
            'count': len(messages),
            'messages': [m.to_dict() for m in messages]
        }, 200

    @classmethod
    def send_message(cls, enquiry_id: str, user_id: str, role: str, data: dict) -> tuple[dict, int]:
        """
        Sends a follow-up conversation reply on an existing enquiry.
        Persists message, triggers status workflow, and generates in-app notifications.
        """
        if not is_valid_uuid(enquiry_id):
            return {'status': 'error', 'message': 'Invalid enquiry ID format.'}, 400

        enquiry = db.session.get(BuyerEnquiry, enquiry_id)
        if not enquiry:
            return {'status': 'error', 'message': 'Enquiry not found.'}, 404

        is_artisan = str(enquiry.artisan_id) == str(user_id)
        is_buyer = str(enquiry.buyer_id) == str(user_id) if enquiry.buyer_id else False

        if not (is_artisan or is_buyer or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to reply to this enquiry.'}, 403

        # Closed enquiry check
        if enquiry.status == 'closed':
            return {
                'status': 'error',
                'message': 'This enquiry is closed. Please submit a new inquiry if you wish to contact the artisan.'
            }, 400

        text = (data.get('message') or '').strip()
        if not text:
            return {'status': 'error', 'message': 'Message cannot be empty.'}, 400
        if len(text) > 5000:
            return {'status': 'error', 'message': 'Message must not exceed 5000 characters.'}, 400

        sender = db.session.get(User, user_id)
        sender_name = sender.full_name if sender else 'User'

        # Determine roles and recipient
        if is_artisan:
            sender_role = 'artisan'
            recipient_id = enquiry.buyer_id
            if not recipient_id:
                return {
                    'status': 'error',
                    'message': 'Cannot send in-app reply: this enquiry was submitted by an unauthenticated visitor.'
                }, 400
        else:
            sender_role = 'buyer'
            recipient_id = enquiry.artisan_id

        now = datetime.now(timezone.utc)
        msg = EnquiryMessage(
            enquiry_id=enquiry.id,
            sender_id=user_id,
            sender_role=sender_role,
            recipient_id=recipient_id,
            message=text,
            is_read=False,
            created_at=now
        )
        db.session.add(msg)

        # Status workflow transitions
        old_status = enquiry.status
        new_status = None

        if sender_role == 'artisan' and enquiry.status in ('pending', 'new'):
            new_status = 'responded'
        elif sender_role == 'buyer' and enquiry.status == 'responded':
            new_status = 'in_discussion'

        if new_status and new_status != old_status:
            enquiry.status = new_status
            history = EnquiryStatusHistory(
                enquiry_id=enquiry.id,
                changed_by_user_id=user_id,
                old_status=old_status,
                new_status=new_status,
                notes=f"Auto-transitioned upon {sender_role} message reply.",
                created_at=now
            )
            db.session.add(history)

        enquiry.updated_at = now

        # Create Notification for recipient
        product_title = enquiry.product.title if enquiry.product else "Craft Enquiry"
        preview_text = text if len(text) <= 120 else f"{text[:117]}..."

        notif = Notification(
            user_id=recipient_id,
            enquiry_id=enquiry.id,
            type='new_reply',
            title=f"New message from {sender_name}",
            message=f"{preview_text} (Re: {product_title})",
            is_read=False,
            created_at=now
        )
        db.session.add(notif)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Reply sent successfully.',
                'data': msg.to_dict(),
                'enquiry_status': enquiry.status
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to send message: {str(e)}'}, 500

    @classmethod
    def update_enquiry_status(cls, enquiry_id: str, user_id: str, role: str, data: dict) -> tuple[dict, int]:
        """
        Updates the status of an enquiry.
        Validates transition permissions (artisan vs buyer).
        """
        if not is_valid_uuid(enquiry_id):
            return {'status': 'error', 'message': 'Invalid enquiry ID format.'}, 400

        enquiry = db.session.get(BuyerEnquiry, enquiry_id)
        if not enquiry:
            return {'status': 'error', 'message': 'Enquiry not found.'}, 404

        is_artisan = str(enquiry.artisan_id) == str(user_id)
        is_buyer = str(enquiry.buyer_id) == str(user_id) if enquiry.buyer_id else False

        if not (is_artisan or is_buyer or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to update this enquiry.'}, 403

        raw_status = (data.get('status') or '').strip().lower().replace(' ', '_')
        if not raw_status or raw_status not in cls.ALLOWED_STATUSES:
            return {
                'status': 'error',
                'message': f"Invalid status '{raw_status}'. Allowed values: Pending, Responded, In Discussion, Accepted, Rejected, Closed."
            }, 400

        target_status = 'pending' if raw_status == 'new' else raw_status
        old_status = 'pending' if enquiry.status == 'new' else enquiry.status

        if target_status == old_status:
            return {
                'status': 'success',
                'message': f"Enquiry is already in '{cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}' status.",
                'enquiry': enquiry.to_dict(include_messages=True, current_user_id=user_id)
            }, 200

        # Permission rules:
        # Buyers can only mark an enquiry as 'closed'.
        if is_buyer and not is_artisan and role != 'admin':
            if target_status != 'closed':
                return {
                    'status': 'error',
                    'message': 'Buyers can only close an enquiry. Only artisans can accept, reject, or mark in discussion.'
                }, 403

        # If already closed, reject reopening
        if old_status == 'closed':
            return {
                'status': 'error',
                'message': 'Closed enquiries cannot be reopened. Please start a new inquiry.'
            }, 400

        now = datetime.now(timezone.utc)
        notes = (data.get('notes') or '').strip()

        enquiry.status = target_status
        enquiry.updated_at = now

        history = EnquiryStatusHistory(
            enquiry_id=enquiry.id,
            changed_by_user_id=user_id,
            old_status=old_status,
            new_status=target_status,
            notes=notes or f"Status changed to {cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}",
            created_at=now
        )
        db.session.add(history)

        # Generate notification for the counterparty
        recipient_id = enquiry.buyer_id if is_artisan else enquiry.artisan_id
        if recipient_id:
            user = db.session.get(User, user_id)
            actor_name = user.full_name if user else 'The other party'
            product_title = enquiry.product.title if enquiry.product else 'Craft'

            notif = Notification(
                user_id=recipient_id,
                enquiry_id=enquiry.id,
                type='status_changed',
                title=f"Enquiry Status: {cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}",
                message=f"{actor_name} updated the status for '{product_title}' to {cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}.",
                is_read=False,
                created_at=now
            )
            db.session.add(notif)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': f"Enquiry status updated to {cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}.",
                'enquiry': enquiry.to_dict(include_messages=True, current_user_id=user_id)
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to update status: {str(e)}'}, 500

    @classmethod
    def get_notifications(cls, user_id: str, params: dict = None) -> tuple[dict, int]:
        """Retrieves in-app notifications for the authenticated user."""
        params = params or {}
        query = Notification.query.filter_by(user_id=user_id)

        unread_only = str(params.get('unread_only', '')).lower() in ('true', '1')
        if unread_only:
            query = query.filter_by(is_read=False)

        query = query.order_by(Notification.created_at.desc())

        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(50, max(1, int(params.get('per_page', 15))))
        except (ValueError, TypeError):
            per_page = 15

        total = query.count()
        unread_count = Notification.query.filter_by(user_id=user_id, is_read=False).count()
        notifications = query.offset((page - 1) * per_page).limit(per_page).all()
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'unread_count': unread_count,
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'notifications': [n.to_dict() for n in notifications]
        }, 200

    @classmethod
    def mark_notification_read(cls, notification_id: str, user_id: str) -> tuple[dict, int]:
        """Marks a single notification as read."""
        if not is_valid_uuid(notification_id):
            return {'status': 'error', 'message': 'Invalid notification ID format.'}, 400

        notif = db.session.get(Notification, notification_id)
        if not notif:
            return {'status': 'error', 'message': 'Notification not found.'}, 404

        if str(notif.user_id) != str(user_id):
            return {'status': 'error', 'message': 'Forbidden.'}, 403

        notif.is_read = True
        try:
            db.session.commit()
            return {'status': 'success', 'notification': notif.to_dict()}, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': str(e)}, 500

    @classmethod
    def mark_all_notifications_read(cls, user_id: str) -> tuple[dict, int]:
        """Marks all unread notifications for a user as read."""
        try:
            Notification.query.filter_by(user_id=user_id, is_read=False).update({'is_read': True})
            db.session.commit()
            return {'status': 'success', 'message': 'All notifications marked as read.'}, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': str(e)}, 500
