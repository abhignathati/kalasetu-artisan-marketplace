"""
Order routes for buyer purchases, artisan fulfillment, order tracking, and status transitions.
Milestone 12: Order Management & Purchase Workflow.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.utils.decorators import role_required, get_active_user
from app.services.order_service import OrderService

order_bp = Blueprint('order', __name__, url_prefix='/api')


# -------------------------------------------------------------
# Buyer Order Endpoints
# -------------------------------------------------------------
@order_bp.route('/orders', methods=['POST'])
@role_required('buyer')
def create_order():
    """
    POST /api/orders
    Creates a new purchase order with atomic stock reduction and fixed unit price snapshot.
    Body: {"product_id": "...", "quantity": 1, "shipping_address": {...}, "buyer_notes": "..."}
    """
    buyer_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = OrderService.create_order(buyer_id, data)
    return jsonify(result), status_code


@order_bp.route('/buyer/orders', methods=['GET'])
@role_required('buyer')
def get_buyer_orders():
    """
    GET /api/buyer/orders
    Returns paginated orders placed by the authenticated buyer.
    Query params: status, sort (newest/oldest), page, per_page.
    """
    buyer_id = get_jwt_identity()
    result, status_code = OrderService.get_buyer_orders(buyer_id, request.args.to_dict())
    return jsonify(result), status_code


# -------------------------------------------------------------
# Artisan Order Endpoints
# -------------------------------------------------------------
@order_bp.route('/artisan/orders', methods=['GET'])
@role_required('artisan')
def get_artisan_orders():
    """
    GET /api/artisan/orders
    Returns paginated orders for the authenticated artisan's products.
    Enforces strict multi-tenant isolation.
    """
    artisan_id = get_jwt_identity()
    result, status_code = OrderService.get_artisan_orders(artisan_id, request.args.to_dict())
    return jsonify(result), status_code


# -------------------------------------------------------------
# Shared Order Lifecycle & Details Endpoints
# -------------------------------------------------------------
@order_bp.route('/orders/<order_id>', methods=['GET'])
@jwt_required()
def get_order_details(order_id):
    """
    GET /api/orders/<order_id>
    Retrieves complete order record, items, shipping details, and status history.
    Requires participant ownership (buyer or artisan).
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = OrderService.get_order_details(order_id, str(user.id), user.role)
    return jsonify(result), status_code


@order_bp.route('/orders/<order_id>/status', methods=['PATCH', 'PUT', 'POST'])
@jwt_required()
def update_order_status(order_id):
    """
    PATCH /api/orders/<order_id>/status
    Transitions the order lifecycle status.
    Body: {"status": "...", "notes": "..."}
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = OrderService.update_order_status(order_id, str(user.id), user.role, data)
    return jsonify(result), status_code


@order_bp.route('/orders/<order_id>/cancel', methods=['POST'])
@jwt_required()
def cancel_order(order_id):
    """
    POST /api/orders/<order_id>/cancel
    Cancels an order and automatically restores reserved inventory.
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = OrderService.cancel_order(order_id, str(user.id), user.role, data)
    return jsonify(result), status_code


@order_bp.route('/orders/<order_id>/history', methods=['GET'])
@jwt_required()
def get_order_history(order_id):
    """
    GET /api/orders/<order_id>/history
    Retrieves status change history for an order.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = OrderService.get_order_history(order_id, str(user.id), user.role)
    return jsonify(result), status_code
