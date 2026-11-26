"""
Cart service implementing buyer shopping cart workflows.
Enforces multi-tenant isolation so buyers can access only their own cart data.
"""
from datetime import datetime, timezone
from sqlalchemy import or_
from extensions import db
from app.models.cart import CartItem
from app.models.product import Product
from app.utils.validators import is_valid_uuid


class CartService:
    """Core business logic for buyer shopping cart management."""

    @classmethod
    def get_cart(cls, buyer_id: str) -> tuple[dict, int]:
        """
        Retrieves all cart items belonging to the authenticated buyer.
        Calculates total count and order subtotal.
        """
        items = CartItem.query.filter_by(buyer_id=buyer_id).order_by(CartItem.created_at.desc()).all()
        cart_data = [item.to_dict() for item in items]
        total_count = sum(item.quantity for item in items)
        subtotal = round(sum(float(item.product.base_price or 0.0) * item.quantity for item in items if item.product), 2)

        return {
            'status': 'success',
            'cart': cart_data,
            'items': cart_data,
            'count': total_count,
            'subtotal': subtotal
        }, 200

    @classmethod
    def add_to_cart(cls, buyer_id: str, data: dict) -> tuple[dict, int]:
        """
        Adds a product to the buyer's cart or increments quantity if already present.
        Validates product status and inventory availability.
        """
        product_id = data.get('product_id')
        if not product_id or not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'A valid product ID is required.'}, 400

        try:
            quantity = int(data.get('quantity', 1))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Quantity must be a valid positive integer.'}, 400

        if quantity <= 0:
            return {'status': 'error', 'message': 'Quantity must be at least 1.'}, 400

        if quantity > 100:
            return {'status': 'error', 'message': 'Maximum quantity per cart item is 100.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if product.status not in ('listed', 'cataloged', 'approved'):
            return {'status': 'error', 'message': 'This craft is not currently active for purchase.'}, 400

        # Prevent artisan adding own product
        if str(product.artisan_id) == str(buyer_id):
            return {'status': 'error', 'message': 'Artisans cannot purchase their own products.'}, 400

        # Check existing cart item
        cart_item = CartItem.query.filter_by(buyer_id=buyer_id, product_id=product_id).first()

        new_total_quantity = quantity if not cart_item else (cart_item.quantity + quantity)
        available_stock = product.stock_quantity if product.stock_quantity is not None else 0

        if available_stock < new_total_quantity:
            return {
                'status': 'error',
                'message': f"Insufficient stock. Requested total {new_total_quantity}, but only {available_stock} available."
            }, 400

        if cart_item:
            cart_item.quantity = new_total_quantity
            cart_item.updated_at = datetime.now(timezone.utc)
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Cart item quantity updated.',
                'item': cart_item.to_dict()
            }, 200
        else:
            cart_item = CartItem(
                buyer_id=buyer_id,
                product_id=product_id,
                quantity=quantity
            )
            db.session.add(cart_item)
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Item added to cart.',
                'item': cart_item.to_dict()
            }, 201

    @classmethod
    def update_quantity(cls, buyer_id: str, item_identifier: str, data: dict) -> tuple[dict, int]:
        """
        Updates the quantity for a specific cart item belonging to the buyer.
        Item identifier can be cart_item.id or product_id.
        """
        if not item_identifier or not is_valid_uuid(item_identifier):
            return {'status': 'error', 'message': 'A valid item identifier is required.'}, 400

        try:
            new_quantity = int(data.get('quantity', 1))
        except (ValueError, TypeError):
            return {'status': 'error', 'message': 'Quantity must be a valid integer.'}, 400

        # Find item belonging to this buyer (cannot access another buyer's item)
        cart_item = CartItem.query.filter(
            CartItem.buyer_id == buyer_id,
            or_(CartItem.id == item_identifier, CartItem.product_id == item_identifier)
        ).first()

        if not cart_item:
            return {'status': 'error', 'message': 'Cart item not found in your shopping cart.'}, 404

        if new_quantity <= 0:
            db.session.delete(cart_item)
            db.session.commit()
            return {'status': 'success', 'message': 'Item removed from cart.'}, 200

        if new_quantity > 100:
            return {'status': 'error', 'message': 'Maximum quantity per cart item is 100.'}, 400

        # Check stock
        product = cart_item.product
        available_stock = product.stock_quantity if (product and product.stock_quantity is not None) else 0
        if available_stock < new_quantity:
            return {
                'status': 'error',
                'message': f"Insufficient stock. Requested {new_quantity}, but only {available_stock} available."
            }, 400

        cart_item.quantity = new_quantity
        cart_item.updated_at = datetime.now(timezone.utc)
        db.session.commit()

        return {
            'status': 'success',
            'message': 'Cart item quantity updated.',
            'item': cart_item.to_dict()
        }, 200

    @classmethod
    def remove_item(cls, buyer_id: str, item_identifier: str) -> tuple[dict, int]:
        """
        Removes an item from the buyer's cart.
        Item identifier can be cart_item.id or product_id.
        """
        if not item_identifier or not is_valid_uuid(item_identifier):
            return {'status': 'error', 'message': 'A valid item identifier is required.'}, 400

        cart_item = CartItem.query.filter(
            CartItem.buyer_id == buyer_id,
            or_(CartItem.id == item_identifier, CartItem.product_id == item_identifier)
        ).first()

        if not cart_item:
            return {'status': 'error', 'message': 'Cart item not found in your shopping cart.'}, 404

        db.session.delete(cart_item)
        db.session.commit()

        return {'status': 'success', 'message': 'Item removed from cart.'}, 200

    @classmethod
    def clear_cart(cls, buyer_id: str) -> tuple[dict, int]:
        """
        Clears all items in the authenticated buyer's cart.
        """
        CartItem.query.filter_by(buyer_id=buyer_id).delete(synchronize_session=False)
        db.session.commit()

        return {'status': 'success', 'message': 'Cart cleared.'}, 200
