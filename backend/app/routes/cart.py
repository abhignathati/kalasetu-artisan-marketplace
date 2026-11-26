"""
Buyer-exclusive shopping cart routes.
Protected strictly by role_required('buyer') - non-buyers receive HTTP 403 Forbidden.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from app.utils.decorators import role_required
from app.services.cart_service import CartService

cart_bp = Blueprint('cart', __name__, url_prefix='/api')


# -------------------------------------------------------------
# View Shopping Cart
# -------------------------------------------------------------
@cart_bp.route('/cart', methods=['GET'])
@cart_bp.route('/buyer/cart', methods=['GET'])
@role_required('buyer')
def get_cart():
    """
    GET /api/cart or /api/buyer/cart
    Returns the authenticated buyer's cart items, total count, and subtotal.
    Requires role: buyer (returns 403 for artisan/admin, 401 for guest).
    """
    buyer_id = get_jwt_identity()
    result, status_code = CartService.get_cart(buyer_id)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Add Item to Cart
# -------------------------------------------------------------
@cart_bp.route('/cart', methods=['POST'])
@cart_bp.route('/buyer/cart', methods=['POST'])
@role_required('buyer')
def add_to_cart():
    """
    POST /api/cart or /api/buyer/cart
    Adds a product to the buyer's cart.
    Body: {"product_id": "...", "quantity": 1}
    Requires role: buyer (returns 403 for artisan/admin, 401 for guest).
    """
    buyer_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = CartService.add_to_cart(buyer_id, data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Update Cart Item Quantity
# -------------------------------------------------------------
@cart_bp.route('/cart/<item_id>', methods=['PUT', 'PATCH'])
@cart_bp.route('/buyer/cart/<item_id>', methods=['PUT', 'PATCH'])
@role_required('buyer')
def update_cart_item(item_id):
    """
    PUT /api/cart/<item_id> or /api/buyer/cart/<item_id>
    Updates quantity for an item in the buyer's cart.
    Body: {"quantity": 2}
    Requires role: buyer (returns 403 for artisan/admin, 401 for guest).
    """
    buyer_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = CartService.update_quantity(buyer_id, item_id, data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Remove Cart Item
# -------------------------------------------------------------
@cart_bp.route('/cart/<item_id>', methods=['DELETE'])
@cart_bp.route('/buyer/cart/<item_id>', methods=['DELETE'])
@role_required('buyer')
def remove_cart_item(item_id):
    """
    DELETE /api/cart/<item_id> or /api/buyer/cart/<item_id>
    Removes a single item from the buyer's cart.
    Requires role: buyer (returns 403 for artisan/admin, 401 for guest).
    """
    buyer_id = get_jwt_identity()
    result, status_code = CartService.remove_item(buyer_id, item_id)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Clear Cart
# -------------------------------------------------------------
@cart_bp.route('/cart', methods=['DELETE'])
@cart_bp.route('/buyer/cart', methods=['DELETE'])
@role_required('buyer')
def clear_cart():
    """
    DELETE /api/cart or /api/buyer/cart
    Clears all items from the buyer's cart.
    Requires role: buyer (returns 403 for artisan/admin, 401 for guest).
    """
    buyer_id = get_jwt_identity()
    result, status_code = CartService.clear_cart(buyer_id)
    return jsonify(result), status_code
