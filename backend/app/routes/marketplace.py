"""
Public Marketplace Blueprint.
Milestone 10: Product Marketplace.
Handles public product catalog browsing, faceted search, category/regional filtering,
detailed craft view, safe artisan storefronts, and buyer enquiries.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.marketplace_service import MarketplaceService

marketplace_bp = Blueprint('marketplace', __name__, url_prefix='/api/marketplace')


@marketplace_bp.route('/products', methods=['GET'])
def get_marketplace_products():
    """
    GET /api/marketplace/products
    Public endpoint: faceted search, category/material/region filters, price range, and sorting.
    Query params: q, category, craft_type, material, region, state, min_price, max_price, sort, page, per_page.
    """
    result, status_code = MarketplaceService.get_public_products(request.args)
    return jsonify(result), status_code


@marketplace_bp.route('/featured', methods=['GET'])
def get_featured_products():
    """
    GET /api/marketplace/featured
    Public endpoint: featured artisan products for homepage hero & showcase.
    """
    try:
        limit = min(50, max(1, int(request.args.get('limit', 6))))
    except (ValueError, TypeError):
        limit = 6
    result, status_code = MarketplaceService.get_featured_products(limit=limit)
    return jsonify(result), status_code


@marketplace_bp.route('/categories', methods=['GET'])
def get_marketplace_categories():
    """
    GET /api/marketplace/categories
    Public endpoint: craft categories with current published product counts.
    """
    result, status_code = MarketplaceService.get_categories_with_counts()
    return jsonify(result), status_code


@marketplace_bp.route('/regions', methods=['GET'])
def get_marketplace_regions():
    """
    GET /api/marketplace/regions
    Public endpoint: states / craft clusters represented by active products.
    """
    result, status_code = MarketplaceService.get_regions_with_counts()
    return jsonify(result), status_code


@marketplace_bp.route('/products/<product_id>', methods=['GET'])
def get_product_details(product_id):
    """
    GET /api/marketplace/products/<product_id>?lang=te
    Public endpoint: detailed product view with AI catalog, verified pricing,
    and safe public artisan storefront summary.
    """
    language = request.args.get('lang', 'en')
    result, status_code = MarketplaceService.get_product_details(product_id, language=language)
    return jsonify(result), status_code


@marketplace_bp.route('/artisans/<artisan_id>', methods=['GET'])
def get_artisan_storefront(artisan_id):
    """
    GET /api/marketplace/artisans/<artisan_id>
    Public endpoint: public artisan profile, craft biography, and published inventory.
    Strict privacy: Never exposes phone, email, or credentials.
    """
    result, status_code = MarketplaceService.get_artisan_storefront(artisan_id)
    return jsonify(result), status_code


@marketplace_bp.route('/products/<product_id>/enquire', methods=['POST'])
@jwt_required(optional=True)
def submit_buyer_enquiry(product_id):
    """
    POST /api/marketplace/products/<product_id>/enquire
    Allows patrons / buyers to enquire directly about a product or request custom commission.
    Accepts both authenticated buyers and public patrons.
    """
    buyer_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = MarketplaceService.create_buyer_enquiry(product_id, data, buyer_user_id=buyer_user_id)
    return jsonify(result), status_code
