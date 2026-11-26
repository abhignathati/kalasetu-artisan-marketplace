"""
Recommendation and matching API endpoints for buyers and artisans.
Milestone 13: Intelligent Buyer-Artisan Matching & Recommendation System.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.services.recommendation_service import RecommendationService
from app.utils.decorators import get_active_user

recommendation_bp = Blueprint('recommendation', __name__, url_prefix='/api')


# -------------------------------------------------------------
# Product Recommendations & Matching
# -------------------------------------------------------------
@recommendation_bp.route('/recommendations/products', methods=['GET'])
@jwt_required(optional=True)
def get_recommended_products():
    """
    GET /api/recommendations/products
    Personalized product recommendations based on preferences, orders, enquiries, and views.
    Query params: category, state, min_price, max_price, in_stock, page, per_page.
    """
    buyer_id = get_jwt_identity()
    result, status_code = RecommendationService.get_recommended_products(
        buyer_id=buyer_id,
        params=request.args.to_dict()
    )
    return jsonify(result), status_code


@recommendation_bp.route('/matching/products', methods=['GET'])
@jwt_required(optional=True)
def match_products():
    """
    GET /api/matching/products
    Transparent product matching engine with scoring formula and human-readable explanations.
    """
    buyer_id = get_jwt_identity()
    result, status_code = RecommendationService.match_products(
        buyer_id=buyer_id,
        params=request.args.to_dict()
    )
    return jsonify(result), status_code


# -------------------------------------------------------------
# Artisan Recommendations & Matching
# -------------------------------------------------------------
@recommendation_bp.route('/recommendations/artisans', methods=['GET'])
@jwt_required(optional=True)
def get_recommended_artisans():
    """
    GET /api/recommendations/artisans
    Personalized artisan recommendations matched to buyer preferences and craft interest.
    """
    buyer_id = get_jwt_identity()
    result, status_code = RecommendationService.get_recommended_artisans(
        buyer_id=buyer_id,
        params=request.args.to_dict()
    )
    return jsonify(result), status_code


@recommendation_bp.route('/matching/artisans', methods=['GET'])
@jwt_required(optional=True)
def match_artisans():
    """
    GET /api/matching/artisans
    Faceted artisan discovery and matching with craft, location, language, and availability filters.
    """
    buyer_id = get_jwt_identity()
    result, status_code = RecommendationService.match_artisans(
        buyer_id=buyer_id,
        params=request.args.to_dict()
    )
    return jsonify(result), status_code


# -------------------------------------------------------------
# Recommendation Feedback & Saved Favourites
# -------------------------------------------------------------
@recommendation_bp.route('/recommendations/feedback', methods=['POST'])
@jwt_required()
def record_recommendation_feedback():
    """
    POST /api/recommendations/feedback
    Persists feedback ('relevant', 'not_relevant', 'dismissed', 'favourite').
    Body: {"product_id": "...", "artisan_id": "...", "feedback_type": "dismissed", "notes": "..."}
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = RecommendationService.record_feedback(str(user.id), data)
    return jsonify(result), status_code


@recommendation_bp.route('/recommendations/favourites', methods=['GET'])
@jwt_required()
def get_buyer_favourites():
    """
    GET /api/recommendations/favourites
    Returns products saved or favourited by the authenticated buyer.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = RecommendationService.get_buyer_favourites(str(user.id), request.args.to_dict())
    return jsonify(result), status_code


# -------------------------------------------------------------
# Buyer Preferences (Explicit Profile Settings)
# -------------------------------------------------------------
@recommendation_bp.route('/buyer/preferences', methods=['GET'])
@jwt_required()
def get_buyer_preferences():
    """
    GET /api/buyer/preferences
    Retrieves explicit preferences for the authenticated buyer.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = RecommendationService.get_buyer_preferences(str(user.id))
    return jsonify(result), status_code


@recommendation_bp.route('/buyer/preferences', methods=['PUT'])
@jwt_required()
def update_buyer_preferences():
    """
    PUT /api/buyer/preferences
    Updates categories, locations, price range, and languages preferred by the buyer.
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = RecommendationService.update_buyer_preferences(str(user.id), data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Interaction Tracking
# -------------------------------------------------------------
@recommendation_bp.route('/products/<product_id>/interaction', methods=['POST'])
@jwt_required(optional=True)
def record_product_interaction(product_id):
    """
    POST /api/products/<product_id>/interaction
    Records views or clicks for behavioral preference learning.
    """
    user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    interaction_type = data.get('interaction_type', 'view')
    result, status_code = RecommendationService.record_interaction(
        user_id=user_id,
        product_id=product_id,
        interaction_type=interaction_type,
        metadata=data.get('metadata')
    )
    return jsonify(result), status_code
