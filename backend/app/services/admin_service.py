"""
AdminService implementing platform administration, user management,
artisan verification, product moderation, order monitoring, enquiry oversight,
platform analytics, and audit logging.
"""
import uuid
from datetime import datetime, timezone, timedelta
from sqlalchemy import func, or_, desc
from sqlalchemy.orm import aliased
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category, ProductCatalog, ProductPricingAnalysis
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.admin_audit_log import AdminAuditLog


class AdminService:
    """Core administrative business operations."""

    OPEN_ENQUIRY_STATUSES = ('open', 'pending', 'new', 'in_discussion')
    RESOLVED_ENQUIRY_STATUSES = ('responded', 'accepted', 'rejected', 'closed', 'resolved', 'replied')

    @staticmethod
    def _parse_pagination(params: dict, default_per_page: int = 20, max_per_page: int = 100) -> tuple[int, int]:
        """Safely parses page and per_page query parameters without raising ValueError."""
        params = params or {}
        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(max_per_page, max(1, int(params.get('per_page', default_per_page))))
        except (ValueError, TypeError):
            per_page = default_per_page
        return page, per_page

    @staticmethod
    def log_action(admin_id, action_type: str, target_entity_type: str, target_entity_id=None, description: str = '', metadata: dict = None):
        """Creates an immutable audit log entry for administrative activity."""
        try:
            admin_uuid = None
            if admin_id:
                try:
                    admin_uuid = uuid.UUID(str(admin_id))
                except (ValueError, TypeError):
                    admin_uuid = None

            log = AdminAuditLog(
                admin_id=admin_uuid,
                action_type=action_type,
                target_entity_type=target_entity_type,
                target_entity_id=str(target_entity_id) if target_entity_id else None,
                description=description,
                action_metadata=metadata or {}
            )
            db.session.add(log)
            db.session.commit()
            return log
        except Exception as e:
            db.session.rollback()
            return None

    @staticmethod
    def get_dashboard_stats() -> dict:
        """Aggregates high-level platform statistics for the administrator overview."""
        # 1. User counts
        total_users = User.query.count()
        artisan_count = User.query.filter_by(role='artisan').count()
        buyer_count = User.query.filter_by(role='buyer').count()
        admin_count = User.query.filter_by(role='admin').count()
        active_users = User.query.filter_by(is_active=True).count()
        deactivated_users = User.query.filter_by(is_active=False).count()

        # 2. Artisan verification counts
        verified_artisans = ArtisanProfile.query.filter_by(verification_status='verified').count()
        pending_artisans = ArtisanProfile.query.filter_by(verification_status='pending').count()
        unverified_artisans = ArtisanProfile.query.filter_by(verification_status='unverified').count()

        # 3. Product counts
        total_products = Product.query.count()
        active_products = Product.query.filter(Product.status.in_(['listed', 'approved'])).count()
        draft_products = Product.query.filter_by(status='draft').count()
        pending_products = Product.query.filter_by(status='pending_approval').count()
        flagged_products = Product.query.filter_by(status='flagged').count()
        rejected_products = Product.query.filter_by(status='rejected').count()

        # 4. Order counts and platform GMV
        total_orders = Order.query.count()
        pending_orders = Order.query.filter(Order.status.in_(['placed', 'confirmed', 'processing', 'ready_to_ship'])).count()
        completed_orders = Order.query.filter_by(status='delivered').count()
        cancelled_orders = Order.query.filter(Order.status.in_(['cancelled', 'rejected'])).count()
        
        gmv_query = db.session.query(func.coalesce(func.sum(Order.total_amount), 0.0)).filter(~Order.status.in_(['cancelled', 'rejected'])).scalar()
        platform_gmv = float(gmv_query) if gmv_query is not None else 0.0

        # 5. Enquiry counts
        total_enquiries = BuyerEnquiry.query.count()
        open_enquiries = BuyerEnquiry.query.filter(
            BuyerEnquiry.status.in_(AdminService.OPEN_ENQUIRY_STATUSES)
        ).count()
        resolved_enquiries = BuyerEnquiry.query.filter(
            BuyerEnquiry.status.in_(AdminService.RESOLVED_ENQUIRY_STATUSES)
        ).count()

        return {
            'users': {
                'total': total_users,
                'artisans': artisan_count,
                'buyers': buyer_count,
                'admins': admin_count,
                'active': active_users,
                'deactivated': deactivated_users
            },
            'artisans': {
                'total': artisan_count,
                'verified': verified_artisans,
                'pending': pending_artisans,
                'unverified': unverified_artisans
            },
            'products': {
                'total': total_products,
                'active': active_products,
                'draft': draft_products,
                'pending_approval': pending_products,
                'flagged': flagged_products,
                'rejected': rejected_products
            },
            'orders': {
                'total': total_orders,
                'pending': pending_orders,
                'completed': completed_orders,
                'cancelled': cancelled_orders,
                'gmv': platform_gmv,
                'currency': 'INR'
            },
            'enquiries': {
                'total': total_enquiries,
                'open': open_enquiries,
                'resolved': resolved_enquiries
            }
        }

    @staticmethod
    def get_recent_activity(limit: int = 5) -> dict:
        """Retrieves recent system events across users, products, orders, and inquiries."""
        # Recent registrations
        recent_users_q = User.query.order_by(User.created_at.desc()).limit(limit).all()
        recent_users = [
            {
                'id': str(u.id),
                'email': u.email,
                'full_name': u.full_name,
                'role': u.role,
                'is_active': u.is_active,
                'created_at': u.created_at.isoformat() if u.created_at else None
            }
            for u in recent_users_q
        ]

        # Recent products
        recent_products_q = Product.query.order_by(Product.created_at.desc()).limit(limit).all()
        recent_products = [
            {
                'id': str(p.id),
                'title': p.title,
                'artisan_name': p.artisan.full_name if p.artisan else 'Unknown Artisan',
                'category_name': p.category.name if p.category else 'Uncategorized',
                'base_price': float(p.base_price) if p.base_price is not None else 0.0,
                'status': p.status,
                'created_at': p.created_at.isoformat() if p.created_at else None
            }
            for p in recent_products_q
        ]

        # Recent orders
        recent_orders_q = Order.query.order_by(Order.created_at.desc()).limit(limit).all()
        recent_orders = [
            {
                'id': str(o.id),
                'order_number': f"ORD-{str(o.id)[:8].upper()}",
                'buyer_name': o.buyer.full_name if o.buyer else 'Unknown Buyer',
                'total_amount': float(o.total_amount) if o.total_amount is not None else 0.0,
                'status': o.status,
                'created_at': o.created_at.isoformat() if o.created_at else None
            }
            for o in recent_orders_q
        ]

        # Recent enquiries
        recent_enquiries_q = BuyerEnquiry.query.order_by(BuyerEnquiry.created_at.desc()).limit(limit).all()
        recent_enquiries = [
            {
                'id': str(e.id),
                'buyer_name': e.buyer.full_name if e.buyer else 'Unknown Buyer',
                'artisan_name': e.artisan.full_name if e.artisan else 'Unknown Artisan',
                'product_title': e.product.title if e.product else 'General Inquiry',
                'subject': e.subject,
                'status': e.status,
                'created_at': e.created_at.isoformat() if e.created_at else None
            }
            for e in recent_enquiries_q
        ]

        return {
            'recent_users': recent_users,
            'recent_products': recent_products,
            'recent_orders': recent_orders,
            'recent_enquiries': recent_enquiries
        }

    @staticmethod
    def get_users(params: dict) -> dict:
        """Lists users with filtering by search, role, active status, and pagination."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        role = params.get('role')
        status = params.get('is_active')
        search = params.get('search', '').strip()

        query = User.query

        if role and role in ('artisan', 'buyer', 'admin'):
            query = query.filter(User.role == role)

        if status is not None and status != '' and status != 'all':
            is_active_bool = str(status).lower() in ('true', '1', 'active')
            query = query.filter(User.is_active == is_active_bool)

        if search:
            search_pattern = f"%{search}%"
            query = query.filter(
                or_(
                    User.full_name.ilike(search_pattern),
                    User.email.ilike(search_pattern),
                    User.phone_number.ilike(search_pattern)
                )
            )

        query = query.order_by(User.created_at.desc())
        total = query.count()
        users = query.offset((page - 1) * per_page).limit(per_page).all()

        return {
            'users': [u.to_dict() for u in users],
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }

    @staticmethod
    def get_user_details(user_id) -> tuple[dict, int]:
        """Fetches detailed profile and platform activity for a specific user."""
        try:
            user_uuid = uuid.UUID(str(user_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid user ID format.'}, 400

        user = db.session.get(User, user_uuid)
        if not user:
            return {'status': 'error', 'message': 'User not found.'}, 404

        data = user.to_dict()

        # Add role-specific metrics
        if user.role == 'artisan':
            data['product_count'] = Product.query.filter_by(artisan_id=user.id).count()
            data['order_count'] = Order.query.filter_by(artisan_id=user.id).count()
            data['enquiry_count'] = BuyerEnquiry.query.filter_by(artisan_id=user.id).count()
        elif user.role == 'buyer':
            data['order_count'] = Order.query.filter_by(buyer_id=user.id).count()
            data['enquiry_count'] = BuyerEnquiry.query.filter_by(buyer_id=user.id).count()

        return {'status': 'success', 'user': data}, 200

    @staticmethod
    def update_user_status(admin_id, user_id, is_active: bool, notes: str = None) -> tuple[dict, int]:
        """Toggles a user's active/deactivated status and logs the intervention."""
        try:
            target_uuid = uuid.UUID(str(user_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid user ID format.'}, 400

        # Prevent sole admin lockout
        if str(admin_id) == str(user_id):
            return {'status': 'error', 'message': 'Administrators cannot deactivate their own account.'}, 400

        user = db.session.get(User, target_uuid)
        if not user:
            return {'status': 'error', 'message': 'User not found.'}, 404

        if user.role == 'admin' and not bool(is_active):
            return {
                'status': 'error',
                'error': 'Forbidden',
                'message': 'Administrator accounts cannot be deactivated through user moderation.'
            }, 403

        previous_status = user.is_active
        user.is_active = bool(is_active)
        db.session.commit()

        # Audit log
        action = 'user_activated' if user.is_active else 'user_deactivated'
        AdminService.log_action(
            admin_id=admin_id,
            action_type=action,
            target_entity_type='user',
            target_entity_id=str(user.id),
            description=f"User {user.email} status changed from {previous_status} to {user.is_active}. Notes: {notes or 'None'}",
            metadata={'previous_status': previous_status, 'new_status': user.is_active, 'notes': notes}
        )

        return {
            'status': 'success',
            'message': f"User account has been {'activated' if user.is_active else 'deactivated'} successfully.",
            'user': user.to_dict()
        }, 200

    @staticmethod
    def get_artisans(params: dict) -> dict:
        """Lists artisans with filtering by craft category, state, verification status, and search."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        state = params.get('state')
        category = params.get('category')
        verification = params.get('verification_status')
        search = params.get('search', '').strip()

        query = db.session.query(User, ArtisanProfile).join(
            ArtisanProfile, User.id == ArtisanProfile.user_id
        ).filter(User.role == 'artisan')

        if verification and verification != 'all':
            query = query.filter(ArtisanProfile.verification_status == verification)

        if state and state != 'all':
            query = query.filter(ArtisanProfile.state.ilike(f"%{state}%"))

        if category and category != 'all':
            query = query.filter(
                or_(
                    ArtisanProfile.craft_category.ilike(f"%{category}%"),
                    ArtisanProfile.craft_type.ilike(f"%{category}%")
                )
            )

        if search:
            search_pat = f"%{search}%"
            query = query.filter(
                or_(
                    User.full_name.ilike(search_pat),
                    User.email.ilike(search_pat),
                    ArtisanProfile.craft_type.ilike(search_pat),
                    ArtisanProfile.craft_category.ilike(search_pat),
                    ArtisanProfile.state.ilike(search_pat),
                    ArtisanProfile.district.ilike(search_pat)
                )
            )

        query = query.order_by(User.created_at.desc())
        total = query.count()
        results = query.offset((page - 1) * per_page).limit(per_page).all()

        artisan_list = []
        for user, profile in results:
            u_dict = user.to_dict()
            product_count = Product.query.filter_by(artisan_id=user.id).count()
            order_count = Order.query.filter_by(artisan_id=user.id).count()
            u_dict['product_count'] = product_count
            u_dict['order_count'] = order_count
            u_dict['verification_status'] = profile.verification_status
            u_dict['moderation_notes'] = profile.moderation_notes
            artisan_list.append(u_dict)

        return {
            'artisans': artisan_list,
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }

    @staticmethod
    def get_artisan_details(artisan_id) -> tuple[dict, int]:
        """Retrieves comprehensive artisan profile, products, and verification history."""
        try:
            artisan_uuid = uuid.UUID(str(artisan_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid artisan ID format.'}, 400

        user = db.session.get(User, artisan_uuid)
        if not user or user.role != 'artisan':
            return {'status': 'error', 'message': 'Artisan not found.'}, 404

        profile = user.artisan_profile
        products = Product.query.filter_by(artisan_id=user.id).order_by(Product.created_at.desc()).all()
        orders = Order.query.filter_by(artisan_id=user.id).order_by(Order.created_at.desc()).all()

        total_sales = sum([float(o.total_amount) for o in orders if o.status not in ('cancelled', 'rejected')])

        return {
            'status': 'success',
            'artisan': {
                'user': user.to_dict(),
                'profile': profile.to_dict() if profile else None,
                'stats': {
                    'total_products': len(products),
                    'total_orders': len(orders),
                    'total_sales': total_sales,
                    'currency': 'INR'
                },
                'products': [p.to_dict() for p in products[:10]],
                'recent_orders': [o.to_dict() for o in orders[:5]]
            }
        }, 200

    @staticmethod
    def update_artisan_verification(admin_id, artisan_id, verification_status: str, moderation_notes: str = None) -> tuple[dict, int]:
        """Updates artisan verification status ('verified', 'pending', 'rejected', 'unverified')."""
        valid_statuses = ('verified', 'pending', 'rejected', 'unverified')
        if verification_status not in valid_statuses:
            return {'status': 'error', 'message': f"Invalid verification status. Must be one of: {', '.join(valid_statuses)}"}, 400

        try:
            artisan_uuid = uuid.UUID(str(artisan_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid artisan ID format.'}, 400

        user = db.session.get(User, artisan_uuid)
        if not user or user.role != 'artisan':
            return {'status': 'error', 'message': 'Artisan not found.'}, 404

        profile = user.artisan_profile
        if not profile:
            profile = ArtisanProfile(user_id=user.id)
            db.session.add(profile)

        previous_status = profile.verification_status
        profile.verification_status = verification_status
        if moderation_notes is not None:
            profile.moderation_notes = moderation_notes
        db.session.commit()

        # Audit log
        AdminService.log_action(
            admin_id=admin_id,
            action_type='artisan_verification_updated',
            target_entity_type='artisan',
            target_entity_id=str(user.id),
            description=f"Artisan {user.full_name} verification status changed from {previous_status} to {verification_status}. Notes: {moderation_notes or 'None'}",
            metadata={'previous_status': previous_status, 'new_status': verification_status, 'notes': moderation_notes}
        )

        return {
            'status': 'success',
            'message': f"Artisan verification updated to '{verification_status}'.",
            'artisan': user.to_dict()
        }, 200

    @staticmethod
    def get_products(params: dict) -> dict:
        """Lists products for administrative moderation with filters and pagination."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        status = params.get('status')
        category_id = params.get('category_id')
        artisan_id = params.get('artisan_id')
        search = params.get('search', '').strip()

        query = Product.query

        if status and status != 'all':
            query = query.filter(Product.status == status)

        if category_id and category_id != 'all':
            try:
                query = query.filter(Product.category_id == int(category_id))
            except (ValueError, TypeError):
                pass

        if artisan_id and artisan_id != 'all':
            try:
                query = query.filter(Product.artisan_id == uuid.UUID(str(artisan_id)))
            except (ValueError, TypeError):
                pass

        if search:
            search_pat = f"%{search}%"
            query = query.filter(
                or_(
                    Product.title.ilike(search_pat),
                    Product.description.ilike(search_pat),
                    Product.story.ilike(search_pat)
                )
            )

        query = query.order_by(Product.created_at.desc())
        total = query.count()
        products = query.offset((page - 1) * per_page).limit(per_page).all()

        serialized = []
        for p in products:
            item = p.to_dict()
            item['artisan_name'] = p.artisan.full_name if p.artisan else 'Unknown Artisan'
            item['artisan_email'] = p.artisan.email if p.artisan else None
            serialized.append(item)

        return {
            'products': serialized,
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }

    @staticmethod
    def get_product_details(product_id) -> tuple[dict, int]:
        """Retrieves complete details for a product including artisan and moderation notes."""
        try:
            prod_uuid = uuid.UUID(str(product_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, prod_uuid)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        data = product.to_dict()
        data['artisan'] = product.artisan.to_dict() if product.artisan else None

        # Add pricing analysis summary if exists
        pricing = ProductPricingAnalysis.query.filter_by(product_id=product.id).first()
        data['pricing_analysis'] = pricing.to_dict() if pricing else None

        # Add catalog summary if exists
        catalog = ProductCatalog.query.filter_by(product_id=product.id).first()
        data['catalog'] = catalog.to_dict() if catalog else None

        return {'status': 'success', 'product': data}, 200

    @staticmethod
    def moderate_product(admin_id, product_id, status: str, moderation_notes: str = None) -> tuple[dict, int]:
        """Updates product status ('approved', 'listed', 'rejected', 'flagged', 'draft') with notes."""
        valid_statuses = ('approved', 'listed', 'rejected', 'flagged', 'draft', 'pending_approval')
        if status not in valid_statuses:
            return {'status': 'error', 'message': f"Invalid product status. Must be one of: {', '.join(valid_statuses)}"}, 400

        try:
            prod_uuid = uuid.UUID(str(product_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, prod_uuid)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        previous_status = product.status
        product.status = status
        if moderation_notes is not None:
            product.moderation_notes = moderation_notes
        db.session.commit()

        # Audit log
        AdminService.log_action(
            admin_id=admin_id,
            action_type='product_moderated',
            target_entity_type='product',
            target_entity_id=str(product.id),
            description=f"Product '{product.title}' status changed from {previous_status} to {status}. Notes: {moderation_notes or 'None'}",
            metadata={'previous_status': previous_status, 'new_status': status, 'notes': moderation_notes}
        )

        return {
            'status': 'success',
            'message': f"Product status updated to '{status}'.",
            'product': product.to_dict()
        }, 200

    @staticmethod
    def get_orders(params: dict) -> dict:
        """Lists platform orders for monitoring with filtering and pagination."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        status = params.get('status')
        date_from = params.get('date_from')
        date_to = params.get('date_to')
        search = params.get('search', '').strip()

        query = Order.query

        if status and status != 'all':
            query = query.filter(Order.status == status)

        if date_from:
            try:
                dt_from = datetime.fromisoformat(date_from)
                query = query.filter(Order.created_at >= dt_from)
            except ValueError:
                pass

        if date_to:
            try:
                dt_to = datetime.fromisoformat(date_to)
                query = query.filter(Order.created_at <= dt_to)
            except ValueError:
                pass

        if search:
            search_pat = f"%{search}%"
            query = query.join(User, Order.buyer_id == User.id).filter(
                or_(
                    User.full_name.ilike(search_pat),
                    User.email.ilike(search_pat)
                )
            )

        query = query.order_by(Order.created_at.desc())
        total = query.count()
        orders = query.offset((page - 1) * per_page).limit(per_page).all()

        return {
            'orders': [o.to_dict() for o in orders],
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }

    @staticmethod
    def get_order_details(order_id) -> tuple[dict, int]:
        """Retrieves comprehensive order details, items, and status transition history."""
        try:
            ord_uuid = uuid.UUID(str(order_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid order ID format.'}, 400

        order = db.session.get(Order, ord_uuid)
        if not order:
            return {'status': 'error', 'message': 'Order not found.'}, 404

        order_data = order.to_dict()
        order_data['items'] = [item.to_dict() for item in order.items]
        order_data['status_history'] = [h.to_dict() for h in order.status_history]

        return {'status': 'success', 'order': order_data}, 200

    @staticmethod
    def update_order_status(admin_id, order_id, new_status: str, admin_notes: str = None) -> tuple[dict, int]:
        """Allows administrative status update or dispute resolution on an order."""
        valid_statuses = ('placed', 'confirmed', 'processing', 'ready_to_ship', 'shipped', 'delivered', 'cancelled', 'rejected')
        if new_status not in valid_statuses:
            return {'status': 'error', 'message': f"Invalid order status. Must be one of: {', '.join(valid_statuses)}"}, 400

        try:
            ord_uuid = uuid.UUID(str(order_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid order ID format.'}, 400

        order = db.session.get(Order, ord_uuid)
        if not order:
            return {'status': 'error', 'message': 'Order not found.'}, 404

        previous_status = order.status
        order.status = new_status
        if admin_notes:
            order.artisan_notes = f"[Admin Intervention]: {admin_notes}"

        # Add history entry
        history_entry = OrderStatusHistory(
            order_id=order.id,
            old_status=previous_status,
            new_status=new_status,
            changed_by_user_id=uuid.UUID(str(admin_id)) if admin_id else None,
            notes=f"Admin status change: {admin_notes or 'Administrative update'}"
        )
        db.session.add(history_entry)
        db.session.commit()

        # Audit log
        AdminService.log_action(
            admin_id=admin_id,
            action_type='order_status_updated',
            target_entity_type='order',
            target_entity_id=str(order.id),
            description=f"Order {order.id} status changed from {previous_status} to {new_status}. Notes: {admin_notes or 'None'}",
            metadata={'previous_status': previous_status, 'new_status': new_status, 'notes': admin_notes}
        )

        return {
            'status': 'success',
            'message': f"Order status updated to '{new_status}'.",
            'order': order.to_dict()
        }, 200

    @staticmethod
    def get_enquiries(params: dict) -> dict:
        """Lists buyer enquiries for administrative oversight without exposing private conversation text."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        status = (params.get('status') or '').strip().lower()
        search = (params.get('search') or '').strip()

        query = BuyerEnquiry.query

        if status and status != 'all':
            if status in ('pending', 'new'):
                query = query.filter(BuyerEnquiry.status.in_(['pending', 'new']))
            else:
                query = query.filter(BuyerEnquiry.status == status)

        if search:
            search_pat = f"%{search}%"
            buyer_user = aliased(User)
            artisan_user = aliased(User)
            query = (
                query.outerjoin(buyer_user, BuyerEnquiry.buyer_id == buyer_user.id)
                .outerjoin(artisan_user, BuyerEnquiry.artisan_id == artisan_user.id)
                .filter(
                    or_(
                        BuyerEnquiry.subject.ilike(search_pat),
                        BuyerEnquiry.buyer_name.ilike(search_pat),
                        BuyerEnquiry.buyer_email.ilike(search_pat),
                        buyer_user.full_name.ilike(search_pat),
                        buyer_user.email.ilike(search_pat),
                        artisan_user.full_name.ilike(search_pat),
                        artisan_user.email.ilike(search_pat),
                    )
                )
            )

        query = query.order_by(BuyerEnquiry.created_at.desc())
        total = query.count()
        enquiries = query.offset((page - 1) * per_page).limit(per_page).all()

        serialized = []
        for e in enquiries:
            item = e.to_dict()
            # Count messages safely without exposing message body
            item['message_count'] = EnquiryMessage.query.filter_by(enquiry_id=e.id).count()
            serialized.append(item)

        return {
            'enquiries': serialized,
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }

    @staticmethod
    def get_enquiry_details(enquiry_id) -> tuple[dict, int]:
        """Provides metadata oversight for a specific enquiry and its timeline."""
        try:
            enq_uuid = uuid.UUID(str(enquiry_id))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Invalid enquiry ID format.'}, 400

        enquiry = db.session.get(BuyerEnquiry, enq_uuid)
        if not enquiry:
            return {'status': 'error', 'message': 'Enquiry not found.'}, 404

        data = enquiry.to_dict()
        data['status_history'] = [h.to_dict() for h in enquiry.status_history]
        data['message_count'] = EnquiryMessage.query.filter_by(enquiry_id=enquiry.id).count()

        return {'status': 'success', 'enquiry': data}, 200

    @staticmethod
    def get_platform_analytics(timeframe: str = 'all') -> dict:
        """Computes comprehensive aggregated platform metrics and trends with optional timeframe filter."""
        normalized_tf = (timeframe or 'all').strip().lower()
        days_map = {
            '7d': 7,
            'week': 7,
            '30d': 30,
            'month': 30,
            '90d': 90,
            'quarter': 90,
        }
        days = days_map.get(normalized_tf)
        cutoff = (datetime.now(timezone.utc) - timedelta(days=days)) if days else None
        if not days:
            normalized_tf = 'all'

        # 1. User registration trends by role
        users_q = db.session.query(User.role, func.count(User.id))
        if cutoff is not None:
            users_q = users_q.filter(User.created_at >= cutoff)
        role_distribution = {role: count for role, count in users_q.group_by(User.role).all()}

        # 2. Product category distribution
        cat_q = db.session.query(Category.name, func.count(Product.id)).join(
            Product, Category.id == Product.category_id
        )
        if cutoff is not None:
            cat_q = cat_q.filter(Product.created_at >= cutoff)
        categories = [{'name': name, 'count': count} for name, count in cat_q.group_by(Category.name).all()]

        # 3. Product status distribution
        prod_status_q = db.session.query(Product.status, func.count(Product.id))
        if cutoff is not None:
            prod_status_q = prod_status_q.filter(Product.created_at >= cutoff)
        product_statuses = {status: count for status, count in prod_status_q.group_by(Product.status).all()}

        # 4. Order status distribution and revenue
        order_q = db.session.query(
            Order.status, func.count(Order.id), func.coalesce(func.sum(Order.total_amount), 0.0)
        )
        if cutoff is not None:
            order_q = order_q.filter(Order.created_at >= cutoff)
        order_metrics = [
            {'status': status, 'count': count, 'total_amount': float(amount)}
            for status, count, amount in order_q.group_by(Order.status).all()
        ]

        # 5. Artisan verification distribution
        ver_q = db.session.query(ArtisanProfile.verification_status, func.count(ArtisanProfile.id))
        if cutoff is not None:
            ver_q = ver_q.filter(ArtisanProfile.created_at >= cutoff)
        verification_metrics = {
            status: count for status, count in ver_q.group_by(ArtisanProfile.verification_status).all()
        }

        # 6. Enquiry resolution rate
        enq_base = BuyerEnquiry.query
        if cutoff is not None:
            enq_base = enq_base.filter(BuyerEnquiry.created_at >= cutoff)
        total_enquiries = enq_base.count()
        resolved_enquiries = enq_base.filter(
            BuyerEnquiry.status.in_(AdminService.RESOLVED_ENQUIRY_STATUSES)
        ).count()
        resolution_rate = round((resolved_enquiries / total_enquiries * 100), 1) if total_enquiries > 0 else 100.0

        return {
            'timeframe': normalized_tf,
            'role_distribution': role_distribution,
            'category_distribution': categories,
            'product_status_distribution': product_statuses,
            'order_metrics': order_metrics,
            'artisan_verification_distribution': verification_metrics,
            'enquiry_stats': {
                'total': total_enquiries,
                'resolved': resolved_enquiries,
                'resolution_rate_percent': resolution_rate
            }
        }

    @staticmethod
    def get_audit_logs(params: dict) -> dict:
        """Retrieves paginated audit logs with filtering by action type, entity, admin, and date."""
        page, per_page = AdminService._parse_pagination(params, default_per_page=20, max_per_page=100)
        action_type = params.get('action_type')
        entity_type = params.get('target_entity_type')
        admin_id = params.get('admin_id')

        query = AdminAuditLog.query

        if action_type and action_type != 'all':
            query = query.filter(AdminAuditLog.action_type == action_type)

        if entity_type and entity_type != 'all':
            query = query.filter(AdminAuditLog.target_entity_type == entity_type)

        if admin_id and admin_id != 'all':
            try:
                query = query.filter(AdminAuditLog.admin_id == uuid.UUID(str(admin_id)))
            except (ValueError, TypeError):
                pass

        query = query.order_by(AdminAuditLog.created_at.desc())
        total = query.count()
        logs = query.offset((page - 1) * per_page).limit(per_page).all()

        return {
            'logs': [log.to_dict() for log in logs],
            'total': total,
            'page': page,
            'per_page': per_page,
            'pages': (total + per_page - 1) // per_page
        }
