"""
Admin routes blueprint.
Provides administrative endpoints for platform management, user administration,
artisan verification, product moderation, order oversight, enquiry monitoring,
platform analytics, and audit logging.
All endpoints require JWT authentication and 'admin' role.
"""
from flask import Blueprint, request, jsonify, g
from app.utils.decorators import role_required
from app.services.admin_service import AdminService

admin_bp = Blueprint('admin', __name__, url_prefix='/api/admin')


# -------------------------------------------------------------
# Dashboard & Overview
# -------------------------------------------------------------
@admin_bp.route('/dashboard', methods=['GET'])
@role_required('admin')
def get_dashboard():
    """Retrieve platform-wide statistics for the administrative dashboard."""
    stats = AdminService.get_dashboard_stats()
    return jsonify({
        'status': 'success',
        'stats': stats
    }), 200


@admin_bp.route('/activity', methods=['GET'])
@role_required('admin')
def get_activity():
    """Retrieve recent platform activities across users, products, orders, and inquiries."""
    try:
        limit = min(50, max(1, int(request.args.get('limit', 5))))
    except (ValueError, TypeError):
        limit = 5
    activity = AdminService.get_recent_activity(limit=limit)
    return jsonify({
        'status': 'success',
        'activity': activity
    }), 200


# -------------------------------------------------------------
# User Management
# -------------------------------------------------------------
@admin_bp.route('/users', methods=['GET'])
@role_required('admin')
def get_users():
    """List users with search, role filters, active status, and pagination."""
    params = request.args.to_dict()
    result = AdminService.get_users(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200


@admin_bp.route('/users/<user_id>', methods=['GET'])
@role_required('admin')
def get_user_details(user_id):
    """Retrieve comprehensive details for a specific user."""
    res, status_code = AdminService.get_user_details(user_id)
    return jsonify(res), status_code


@admin_bp.route('/users/<user_id>/status', methods=['PATCH', 'PUT', 'POST'])
@role_required('admin')
def update_user_status(user_id):
    """Toggle a user's active/deactivated state. Prevents sole admin lockout."""
    data = request.get_json() or {}
    if 'is_active' not in data:
        return jsonify({'status': 'error', 'message': 'Missing is_active field in request body.'}), 400

    admin_id = g.current_user.id
    res, status_code = AdminService.update_user_status(
        admin_id=admin_id,
        user_id=user_id,
        is_active=bool(data.get('is_active')),
        notes=data.get('notes')
    )
    return jsonify(res), status_code


# -------------------------------------------------------------
# Artisan Management
# -------------------------------------------------------------
@admin_bp.route('/artisans', methods=['GET'])
@role_required('admin')
def get_artisans():
    """List registered artisans with state, category, verification filters, and search."""
    params = request.args.to_dict()
    result = AdminService.get_artisans(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200


@admin_bp.route('/artisans/<artisan_id>', methods=['GET'])
@role_required('admin')
def get_artisan_details(artisan_id):
    """Retrieve detailed artisan profile, catalogue metrics, and recent orders."""
    res, status_code = AdminService.get_artisan_details(artisan_id)
    return jsonify(res), status_code


@admin_bp.route('/artisans/<artisan_id>/verification', methods=['PATCH', 'PUT', 'POST'])
@role_required('admin')
def update_artisan_verification(artisan_id):
    """Approve or reject artisan verification with moderation notes."""
    data = request.get_json() or {}
    status = data.get('verification_status')
    if not status:
        return jsonify({'status': 'error', 'message': 'verification_status is required.'}), 400

    admin_id = g.current_user.id
    res, status_code = AdminService.update_artisan_verification(
        admin_id=admin_id,
        artisan_id=artisan_id,
        verification_status=status,
        moderation_notes=data.get('moderation_notes')
    )
    return jsonify(res), status_code


# -------------------------------------------------------------
# Product & Catalog Moderation
# -------------------------------------------------------------
@admin_bp.route('/products', methods=['GET'])
@role_required('admin')
def get_products():
    """List products across all artisans for administrative review and moderation."""
    params = request.args.to_dict()
    result = AdminService.get_products(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200


@admin_bp.route('/products/<product_id>', methods=['GET'])
@role_required('admin')
def get_product_details(product_id):
    """Retrieve product moderation details including pricing analysis and catalog."""
    res, status_code = AdminService.get_product_details(product_id)
    return jsonify(res), status_code


@admin_bp.route('/products/<product_id>/moderation', methods=['PATCH', 'PUT', 'POST'])
@role_required('admin')
def moderate_product(product_id):
    """Approve, reject, or flag a product with moderation notes."""
    data = request.get_json() or {}
    status = data.get('status')
    if not status:
        return jsonify({'status': 'error', 'message': 'status field is required.'}), 400

    admin_id = g.current_user.id
    res, status_code = AdminService.moderate_product(
        admin_id=admin_id,
        product_id=product_id,
        status=status,
        moderation_notes=data.get('moderation_notes')
    )
    return jsonify(res), status_code


# -------------------------------------------------------------
# Order Management & Intervention
# -------------------------------------------------------------
@admin_bp.route('/orders', methods=['GET'])
@role_required('admin')
def get_orders():
    """List platform orders with status, date filters, and search."""
    params = request.args.to_dict()
    result = AdminService.get_orders(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200


@admin_bp.route('/orders/<order_id>', methods=['GET'])
@role_required('admin')
def get_order_details(order_id):
    """Retrieve order details with line items and transition history."""
    res, status_code = AdminService.get_order_details(order_id)
    return jsonify(res), status_code


@admin_bp.route('/orders/<order_id>/status', methods=['PATCH', 'PUT', 'POST'])
@role_required('admin')
def update_order_status(order_id):
    """Administrative intervention to update order status."""
    data = request.get_json() or {}
    new_status = data.get('new_status')
    if not new_status:
        return jsonify({'status': 'error', 'message': 'new_status field is required.'}), 400

    admin_id = g.current_user.id
    res, status_code = AdminService.update_order_status(
        admin_id=admin_id,
        order_id=order_id,
        new_status=new_status,
        admin_notes=data.get('admin_notes')
    )
    return jsonify(res), status_code


# -------------------------------------------------------------
# Enquiry Oversight
# -------------------------------------------------------------
@admin_bp.route('/enquiries', methods=['GET'])
@role_required('admin')
def get_enquiries():
    """List buyer enquiries with status and search filters."""
    params = request.args.to_dict()
    result = AdminService.get_enquiries(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200


@admin_bp.route('/enquiries/<enquiry_id>', methods=['GET'])
@role_required('admin')
def get_enquiry_details(enquiry_id):
    """Retrieve metadata oversight for a specific enquiry without exposing private message content."""
    res, status_code = AdminService.get_enquiry_details(enquiry_id)
    return jsonify(res), status_code


# -------------------------------------------------------------
# Platform Analytics
# -------------------------------------------------------------
@admin_bp.route('/analytics', methods=['GET'])
@role_required('admin')
def get_analytics():
    """Compute aggregated platform analytics, user growth, category and order trends."""
    timeframe = request.args.get('timeframe', 'all')
    analytics = AdminService.get_platform_analytics(timeframe=timeframe)
    return jsonify({
        'status': 'success',
        'analytics': analytics
    }), 200


# -------------------------------------------------------------
# Audit Logs
# -------------------------------------------------------------
@admin_bp.route('/audit-logs', methods=['GET'])
@role_required('admin')
def get_audit_logs():
    """Retrieve immutable audit log history for administrative actions."""
    params = request.args.to_dict()
    result = AdminService.get_audit_logs(params)
    return jsonify({
        'status': 'success',
        **result
    }), 200
