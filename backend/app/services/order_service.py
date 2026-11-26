"""
Order service implementing buyer purchases, inventory reservation/restoration,
artisan fulfillment workflows, and in-app order notifications.
Milestone 12: Order Management & Purchase Workflow.
"""
from datetime import datetime, timezone
from extensions import db
from app.models.user import User
from app.models.product import Product
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.notification import Notification
from app.utils.validators import is_valid_uuid


class OrderService:
    """Core business logic for purchases, safe inventory management, and fulfillment lifecycle."""

    STATUS_DISPLAY_MAP = {
        'placed': 'Placed',
        'confirmed': 'Confirmed',
        'processing': 'Processing',
        'ready_to_ship': 'Ready to Ship',
        'shipped': 'Shipped',
        'delivered': 'Delivered',
        'cancelled': 'Cancelled',
        'rejected': 'Rejected',
    }

    TERMINAL_STATUSES = {'delivered', 'cancelled', 'rejected'}

    VALID_TRANSITIONS = {
        'placed': {'confirmed', 'rejected', 'cancelled'},
        'confirmed': {'processing', 'cancelled', 'ready_to_ship'},
        'processing': {'ready_to_ship', 'cancelled'},
        'ready_to_ship': {'shipped'},
        'shipped': {'delivered'},
        'delivered': set(),
        'cancelled': set(),
        'rejected': set(),
    }

    @classmethod
    def create_order(cls, buyer_id: str, data: dict) -> tuple[dict, int]:
        """
        Creates a purchase order request with atomic stock reservation and price snapshotting.
        Prevents overselling via PostgreSQL row-level locking (with_for_update).
        """
        product_id = data.get('product_id')
        if not product_id or not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'A valid product ID is required.'}, 400

        # Validate quantity
        try:
            quantity = int(data.get('quantity', 1))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Quantity must be a valid positive integer.'}, 400

        if quantity <= 0:
            return {'status': 'error', 'message': 'Order quantity must be at least 1.'}, 400
        if quantity > 100:
            return {'status': 'error', 'message': 'Maximum order quantity per request is 100.'}, 400

        # Validate shipping address
        shipping_addr = data.get('shipping_address') or {}
        if not isinstance(shipping_addr, dict):
            return {'status': 'error', 'message': 'Shipping address must be provided as an object.'}, 400

        full_name = str(shipping_addr.get('full_name', '')).strip()
        phone = str(shipping_addr.get('phone', '')).strip()
        street = str(shipping_addr.get('street', '')).strip()
        city = str(shipping_addr.get('city', '')).strip()
        state = str(shipping_addr.get('state', '')).strip()
        postal_code = str(shipping_addr.get('postal_code', '')).strip()

        if not (full_name and phone and street and city and state and postal_code):
            return {
                'status': 'error',
                'message': 'Please complete all shipping address fields (full name, phone, street, city, state, postal code).'
            }, 400

        # Atomic product lookup with row lock to prevent race conditions / overselling
        product = db.session.query(Product).filter_by(id=product_id).with_for_update().first()
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if product.status not in ('listed', 'cataloged'):
            return {'status': 'error', 'message': 'This craft is not currently active for purchase.'}, 400

        # Prevent artisan ordering own product
        if str(product.artisan_id) == str(buyer_id):
            return {'status': 'error', 'message': 'Artisans cannot purchase their own products.'}, 400

        # Stock check
        available_stock = product.stock_quantity if product.stock_quantity is not None else 0
        if available_stock < quantity:
            return {
                'status': 'error',
                'message': f"Insufficient stock. Requested {quantity}, but only {available_stock} available."
            }, 400

        # Fixed price snapshot at time of order
        unit_price = float(product.base_price) if product.base_price is not None else 0.0
        total_amount = round(unit_price * quantity, 2)

        # Inventory reservation policy: decrement available stock
        product.stock_quantity = available_stock - quantity

        now = datetime.now(timezone.utc)
        buyer_notes = (data.get('buyer_notes') or '').strip()

        # Create Order entity
        order = Order(
            buyer_id=buyer_id,
            artisan_id=product.artisan_id,
            product_id=product.id,
            quantity=quantity,
            unit_price=unit_price,
            total_amount=total_amount,
            status='placed',
            shipping_address={
                'full_name': full_name,
                'phone': phone,
                'street': street,
                'city': city,
                'state': state,
                'postal_code': postal_code,
                'country': shipping_addr.get('country', 'India')
            },
            buyer_notes=buyer_notes or None,
            created_at=now,
            updated_at=now
        )
        db.session.add(order)
        db.session.flush()

        # Create OrderItem record for line item auditing
        order_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            quantity=quantity,
            unit_price=unit_price,
            total_price=total_amount,
            created_at=now
        )
        db.session.add(order_item)

        # Create OrderStatusHistory initial entry
        history = OrderStatusHistory(
            order_id=order.id,
            changed_by_user_id=buyer_id,
            old_status=None,
            new_status='placed',
            notes=buyer_notes or 'Order placed by buyer.',
            created_at=now
        )
        db.session.add(history)

        # Create Notification for the Artisan
        notif = Notification(
            user_id=product.artisan_id,
            order_id=order.id,
            type='new_order',
            title='New Purchase Order',
            message=f"New order for {quantity}x '{product.title}' (Total: ₹{total_amount:,.2f})",
            is_read=False,
            created_at=now
        )
        db.session.add(notif)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Order placed successfully! The artisan has been notified.',
                'order': order.to_dict(include_history=True)
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to create order: {str(e)}'}, 500

    @classmethod
    def get_buyer_orders(cls, buyer_id: str, params: dict = None) -> tuple[dict, int]:
        """Retrieves paginated orders placed by the authenticated buyer."""
        params = params or {}
        query = Order.query.filter_by(buyer_id=buyer_id)

        # Filter by status
        status = (params.get('status') or '').strip().lower().replace(' ', '_')
        if status and status in Order.VALID_STATUSES:
            query = query.filter_by(status=status)

        # Sort
        sort = (params.get('sort') or 'newest').strip().lower()
        if sort == 'oldest':
            query = query.order_by(Order.created_at.asc())
        else:
            query = query.order_by(Order.created_at.desc())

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
        orders = query.offset((page - 1) * per_page).limit(per_page).all()
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(orders),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'orders': [o.to_dict(include_history=False) for o in orders]
        }, 200

    @classmethod
    def get_artisan_orders(cls, artisan_id: str, params: dict = None) -> tuple[dict, int]:
        """Retrieves paginated orders received by the authenticated artisan."""
        params = params or {}
        query = Order.query.filter_by(artisan_id=artisan_id)

        # Filter by status
        status = (params.get('status') or '').strip().lower().replace(' ', '_')
        if status and status in Order.VALID_STATUSES:
            query = query.filter_by(status=status)

        # Sort
        sort = (params.get('sort') or 'newest').strip().lower()
        if sort == 'oldest':
            query = query.order_by(Order.created_at.asc())
        else:
            query = query.order_by(Order.created_at.desc())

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
        orders = query.offset((page - 1) * per_page).limit(per_page).all()
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(orders),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'orders': [o.to_dict(include_history=False) for o in orders]
        }, 200

    @classmethod
    def get_order_details(cls, order_id: str, user_id: str, role: str) -> tuple[dict, int]:
        """Retrieves complete order record with status history and shipping info."""
        if not is_valid_uuid(order_id):
            return {'status': 'error', 'message': 'Invalid order ID format.'}, 400

        order = db.session.get(Order, order_id)
        if not order:
            return {'status': 'error', 'message': 'Order not found.'}, 404

        is_buyer = str(order.buyer_id) == str(user_id)
        is_artisan = str(order.artisan_id) == str(user_id)

        if not (is_buyer or is_artisan or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to view this order.'}, 403

        return {
            'status': 'success',
            'order': order.to_dict(include_history=True)
        }, 200

    @classmethod
    def update_order_status(cls, order_id: str, user_id: str, role: str, data: dict) -> tuple[dict, int]:
        """
        Updates fulfillment or order status with strict lifecycle rules and inventory restoration.
        """
        if not is_valid_uuid(order_id):
            return {'status': 'error', 'message': 'Invalid order ID format.'}, 400

        order = db.session.get(Order, order_id)
        if not order:
            return {'status': 'error', 'message': 'Order not found.'}, 404

        is_buyer = str(order.buyer_id) == str(user_id)
        is_artisan = str(order.artisan_id) == str(user_id)

        if not (is_buyer or is_artisan or role == 'admin'):
            return {'status': 'error', 'message': 'You do not have permission to modify this order.'}, 403

        raw_status = (data.get('status') or '').strip().lower().replace(' ', '_')
        if raw_status not in Order.VALID_STATUSES:
            return {
                'status': 'error',
                'message': f"Invalid status '{raw_status}'. Allowed statuses: {', '.join(Order.VALID_STATUSES)}."
            }, 400

        old_status = order.status
        target_status = raw_status

        if target_status == old_status:
            return {
                'status': 'success',
                'message': f"Order is already in '{cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}' status.",
                'order': order.to_dict(include_history=True)
            }, 200

        # Terminal status check: cannot update delivered, cancelled, or rejected orders
        if old_status in cls.TERMINAL_STATUSES:
            return {
                'status': 'error',
                'message': f"Cannot update order in terminal status '{cls.STATUS_DISPLAY_MAP.get(old_status, old_status)}'."
            }, 400

        # State transition validity
        allowed_next = cls.VALID_TRANSITIONS.get(old_status, set())
        if target_status not in allowed_next:
            return {
                'status': 'error',
                'message': f"Invalid transition from '{cls.STATUS_DISPLAY_MAP.get(old_status, old_status)}' to '{cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}'."
            }, 400

        # Role permission checks:
        if is_buyer and not is_artisan and role != 'admin':
            # Buyer can only cancel while order is in placed or confirmed status, or confirm delivery if shipped
            if target_status == 'cancelled':
                if old_status not in ('placed', 'confirmed'):
                    return {
                        'status': 'error',
                        'message': 'Orders can only be cancelled while in placed or confirmed status. Production or shipping has already started.'
                    }, 400
            elif target_status == 'delivered':
                if old_status != 'shipped':
                    return {
                        'status': 'error',
                        'message': 'Delivery receipt can only be confirmed for shipped orders.'
                    }, 400
            else:
                return {
                    'status': 'error',
                    'message': 'Buyers can only cancel their order or confirm delivery receipt.'
                }, 403

        if is_artisan and target_status == 'cancelled':
            # Artisan should use 'rejected' if declining a new order
            target_status = 'rejected'

        now = datetime.now(timezone.utc)
        notes = (data.get('notes') or '').strip()

        # Inventory restoration policy on Cancellation or Rejection:
        if target_status in ('cancelled', 'rejected'):
            product = db.session.query(Product).filter_by(id=order.product_id).with_for_update().first()
            if product:
                product.stock_quantity = (product.stock_quantity or 0) + order.quantity

        order.status = target_status
        order.updated_at = now
        if is_artisan and notes:
            order.artisan_notes = notes

        # Add Status History Entry
        history = OrderStatusHistory(
            order_id=order.id,
            changed_by_user_id=user_id,
            old_status=old_status,
            new_status=target_status,
            notes=notes or f"Status transitioned to {cls.STATUS_DISPLAY_MAP.get(target_status, target_status)}",
            created_at=now
        )
        db.session.add(history)

        # Notify the counterparty
        recipient_id = order.buyer_id if is_artisan else order.artisan_id
        product_title = order.product.title if order.product else 'Craft Order'
        display_status = cls.STATUS_DISPLAY_MAP.get(target_status, target_status)

        notif_type = f"order_{target_status}"
        notif = Notification(
            user_id=recipient_id,
            order_id=order.id,
            type=notif_type,
            title=f"Order Status: {display_status}",
            message=f"Your order for '{product_title}' is now {display_status}." + (f" Notes: {notes}" if notes else ""),
            is_read=False,
            created_at=now
        )
        db.session.add(notif)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': f"Order status updated to {display_status}.",
                'order': order.to_dict(include_history=True)
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to update order status: {str(e)}'}, 500

    @classmethod
    def cancel_order(cls, order_id: str, user_id: str, role: str, data: dict) -> tuple[dict, int]:
        """Convenience method for order cancellation by buyer or artisan."""
        data = data or {}
        data['status'] = 'cancelled'
        return cls.update_order_status(order_id, user_id, role, data)

    @classmethod
    def get_order_history(cls, order_id: str, user_id: str, role: str) -> tuple[dict, int]:
        """Retrieves chronological status change history for an order."""
        if not is_valid_uuid(order_id):
            return {'status': 'error', 'message': 'Invalid order ID format.'}, 400

        order = db.session.get(Order, order_id)
        if not order:
            return {'status': 'error', 'message': 'Order not found.'}, 404

        is_buyer = str(order.buyer_id) == str(user_id)
        is_artisan = str(order.artisan_id) == str(user_id)

        if not (is_buyer or is_artisan or role == 'admin'):
            return {'status': 'error', 'message': 'Unauthorized.'}, 403

        history = OrderStatusHistory.query.filter_by(order_id=order.id)\
            .order_by(OrderStatusHistory.created_at.asc()).all()

        return {
            'status': 'success',
            'order_id': str(order.id),
            'history': [h.to_dict() for h in history]
        }, 200
