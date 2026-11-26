"""
Artisan profile, dashboard analytics, and product inventory endpoints.
Protected by role-based access control (role == 'artisan').
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import get_jwt_identity
from app.utils.decorators import role_required
from app.services.artisan_service import ArtisanService
from app.services.ai_catalog_service import AICatalogService
from app.services.image_enhancement_service import ImageEnhancementService
from app.services.pricing_analysis_service import PricingAnalysisService
from app.services.market_opportunity_service import MarketOpportunityService

artisan_bp = Blueprint('artisan', __name__, url_prefix='/api/artisan')


# -------------------------------------------------------------
# Dashboard & Analytics Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/dashboard', methods=['GET'])
@role_required('artisan')
def get_artisan_dashboard():
    """
    GET /api/artisan/dashboard
    Returns real PostgreSQL stats (total, published, draft products, enquiries),
    profile completion percentage, and 5 most recent products.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.get_dashboard_summary(artisan_user_id)
    return jsonify(result), status_code


@artisan_bp.route('/profile/completion', methods=['GET'])
@role_required('artisan')
def get_profile_completion():
    """
    GET /api/artisan/profile/completion
    Returns breakdown of completed and missing profile fields.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.get_profile(artisan_user_id)
    if status_code == 200:
        return jsonify({
            'status': 'success',
            'completion': result.get('completion', {})
        }), 200
    return jsonify(result), status_code


# -------------------------------------------------------------
# Profile Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/profile', methods=['GET'])
@role_required('artisan')
def get_artisan_profile():
    """
    GET /api/artisan/profile
    Retrieves the authenticated artisan's craft details and onboarding progress.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.get_profile(artisan_user_id)
    return jsonify(result), status_code


@artisan_bp.route('/profile', methods=['POST', 'PUT'])
@role_required('artisan')
def save_artisan_profile():
    """
    POST /api/artisan/profile
    PUT /api/artisan/profile
    Saves or updates artisan onboarding details.
    Enforces that role cannot be changed.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = ArtisanService.save_profile(artisan_user_id, data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Product Inventory Endpoints (Artisan Owned)
# -------------------------------------------------------------
@artisan_bp.route('/products/upload', methods=['POST'])
@role_required('artisan')
def upload_product_image():
    """
    POST /api/artisan/products/upload
    Accepts multipart/form-data with image file ('file' or 'image').
    Optionally accepts 'product_id' or product fields ('title', etc.).
    Validates format, magic bytes via Pillow, file size <= 5MB.
    Generates UUID filename, saves to uploads directory, links to database.
    """
    artisan_user_id = get_jwt_identity()
    file = request.files.get('file') or request.files.get('image')
    form_data = request.form.to_dict()
    result, status_code = ArtisanService.upload_product_image(artisan_user_id, file, form_data)
    return jsonify(result), status_code


@artisan_bp.route('/products', methods=['GET'])
@role_required('artisan')
def list_products():
    """
    GET /api/artisan/products
    Lists all products belonging to the authenticated artisan with optional filters.
    Query params: status, category_id, search.
    """
    artisan_user_id = get_jwt_identity()
    status_filter = request.args.get('status')
    category_id = request.args.get('category_id')
    search = request.args.get('search')

    result, status_code = ArtisanService.get_products(
        artisan_user_id,
        status_filter=status_filter,
        category_id=category_id,
        search=search
    )
    return jsonify(result), status_code


@artisan_bp.route('/products', methods=['POST'])
@role_required('artisan')
def create_product():
    """
    POST /api/artisan/products
    Creates a new handmade product listing for the authenticated artisan.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = ArtisanService.create_product(artisan_user_id, data)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>', methods=['GET'])
@role_required('artisan')
def get_product(product_id):
    """
    GET /api/artisan/products/<product_id>
    Fetches single product verifying artisan ownership.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.get_product_by_id(artisan_user_id, product_id)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>', methods=['PUT'])
@role_required('artisan')
def update_product(product_id):
    """
    PUT /api/artisan/products/<product_id>
    Updates product details verifying artisan ownership.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = ArtisanService.update_product(artisan_user_id, product_id, data)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>', methods=['DELETE'])
@role_required('artisan')
def delete_product(product_id):
    """
    DELETE /api/artisan/products/<product_id>
    Deletes product verifying artisan ownership.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.delete_product(artisan_user_id, product_id)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Categories & Enquiries Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/categories', methods=['GET'])
@role_required('artisan')
def list_categories():
    """
    GET /api/artisan/categories
    Returns all craft categories.
    """
    result, status_code = ArtisanService.get_categories()
    return jsonify(result), status_code


@artisan_bp.route('/enquiries', methods=['GET'])
@role_required('artisan')
def list_enquiries():
    """
    GET /api/artisan/enquiries
    Returns buyer enquiries for the authenticated artisan.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ArtisanService.get_enquiries(artisan_user_id, request.args.to_dict())
    return jsonify(result), status_code


# -------------------------------------------------------------
# AI Vision Product Catalog Generator Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/ai-config', methods=['GET'])
@role_required('artisan')
def get_ai_configuration_status():
    """
    GET /api/artisan/ai-config
    Returns whether AI vision service is configured, active model, and supported languages.
    Does not expose secret keys.
    """
    creds = AICatalogService.get_api_credentials()
    return jsonify({
        'status': 'success',
        'is_configured': bool(creds['gemini_key'] or creds['openai_key']),
        'provider': 'gemini' if creds['gemini_key'] else ('openai' if creds['openai_key'] else None),
        'model': creds['gemini_model'] if creds['gemini_key'] else (creds['openai_model'] if creds['openai_key'] else None),
        'supported_languages': [
            {'code': 'te', 'label': 'Telugu (తెలుగు)'},
            {'code': 'hi', 'label': 'Hindi (हिन्दी)'},
            {'code': 'en', 'label': 'English'}
        ]
    }), 200


@artisan_bp.route('/products/<product_id>/generate-catalog', methods=['POST'])
@role_required('artisan')
def generate_product_catalog(product_id):
    """
    POST /api/artisan/products/<product_id>/generate-catalog
    Generates AI catalog by analyzing uploaded product photograph + voice description.
    Accepts JSON body: { "language": "te" | "hi" | "en" }
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    target_lang = data.get('language', 'en')
    result, status_code = AICatalogService.generate_catalog(artisan_user_id, product_id, target_lang)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/catalog', methods=['GET'])
@role_required('artisan')
def get_product_catalog(product_id):
    """
    GET /api/artisan/products/<product_id>/catalog?lang=te
    Retrieves stored product catalog from PostgreSQL.
    """
    artisan_user_id = get_jwt_identity()
    lang = request.args.get('lang')
    result, status_code = AICatalogService.get_catalog(artisan_user_id, product_id, lang)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/catalog', methods=['PUT'])
@role_required('artisan')
def save_product_catalog(product_id):
    """
    PUT /api/artisan/products/<product_id>/catalog
    Edits and persists catalog information (draft or listed status).
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = AICatalogService.save_catalog(artisan_user_id, product_id, data)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/publish', methods=['POST'])
@role_required('artisan')
def publish_product_catalog(product_id):
    """
    POST /api/artisan/products/<product_id>/publish
    Publishes product and its catalog to live marketplace status.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = AICatalogService.publish_catalog(artisan_user_id, product_id, data=data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# AI Image Enhancement Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/images/presets', methods=['GET'])
@role_required('artisan')
def get_enhancement_presets():
    """
    GET /api/artisan/images/presets
    Returns dictionary of available enhancement presets and options.
    """
    return jsonify({
        'status': 'success',
        'presets': ImageEnhancementService.PRESETS
    }), 200


@artisan_bp.route('/images/enhance', methods=['POST'])
@role_required('artisan')
def enhance_image():
    """
    POST /api/artisan/images/enhance
    Enhances a product photograph using Pillow.
    Accepts multipart/form-data with 'file', or JSON with 'image_url' / 'product_id'.
    Accepts 'preset' ('balanced', 'clarity', 'studio_light', 'vivid', 'studio_clean')
    and optional custom adjustment 'options'.
    """
    artisan_user_id = get_jwt_identity()

    if request.content_type and 'multipart/form-data' in request.content_type:
        file = request.files.get('file') or request.files.get('image')
        product_id = request.form.get('product_id')
        image_url = request.form.get('image_url')
        preset = request.form.get('preset', 'balanced')
        options_raw = request.form.get('options')
        options = {}
        if options_raw:
            try:
                import json
                options = json.loads(options_raw) if isinstance(options_raw, str) else options_raw
            except Exception:
                options = {}
    else:
        data = request.get_json(silent=True) or {}
        file = None
        product_id = data.get('product_id')
        image_url = data.get('image_url')
        preset = data.get('preset', 'balanced')
        options = data.get('options') or {}

    result, status_code = ImageEnhancementService.enhance_product_image(
        user_id=artisan_user_id,
        product_id=product_id,
        image_url=image_url,
        file=file,
        preset=preset,
        options=options
    )
    return jsonify(result), status_code


@artisan_bp.route('/images/select', methods=['POST'])
@role_required('artisan')
def select_image_version():
    """
    POST /api/artisan/images/select
    Selects either 'enhanced' or 'original' photo as the primary product image.
    Accepts JSON body: { "product_id": "...", "selected_version": "enhanced" | "original", "enhancement_id": "..." }
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    product_id = data.get('product_id')
    selected_version = data.get('selected_version')
    enhancement_id = data.get('enhancement_id')

    if not product_id or not selected_version:
        return jsonify({
            'status': 'error',
            'message': 'product_id and selected_version are required.'
        }), 400

    result, status_code = ImageEnhancementService.select_image_version(
        user_id=artisan_user_id,
        product_id=product_id,
        selected_version=selected_version,
        enhancement_id=enhancement_id
    )
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/enhancement', methods=['GET'])
@role_required('artisan')
def get_product_enhancement(product_id):
    """
    GET /api/artisan/products/<product_id>/enhancement
    Returns current original, enhanced, and active image state for the product.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = ImageEnhancementService.get_product_enhancement(artisan_user_id, product_id)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Evidence-Based Market Pricing Analysis Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/products/<product_id>/pricing', methods=['GET'])
@role_required('artisan')
def get_product_pricing(product_id):
    """
    GET /api/artisan/products/<product_id>/pricing?lang=te
    Retrieves full pricing analysis, comparable benchmarks, and cost breakdown.
    """
    artisan_user_id = get_jwt_identity()
    language = request.args.get('lang', 'en')
    result, status_code = PricingAnalysisService.get_product_pricing(artisan_user_id, product_id, language=language)
    return jsonify(result), status_code


@artisan_bp.route('/pricing/analyze', methods=['POST'])
@artisan_bp.route('/products/pricing/analyze', methods=['POST'])
@artisan_bp.route('/products/<product_id>/pricing/analyze', methods=['POST'])
@role_required('artisan')
def analyze_product_pricing(product_id=None):
    """
    POST /api/artisan/pricing/analyze
    POST /api/artisan/products/pricing/analyze
    POST /api/artisan/products/<product_id>/pricing/analyze
    Executes or refreshes market pricing analysis with optional cost overrides or draft product data.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    cost_overrides = data.get('cost_inputs') or {}
    language = data.get('language', 'en')

    # Detect product details if passed for an uncreated product
    product_data = data.get('product_data')
    if not product_data and any(k in data for k in ['title', 'category_id', 'category_name', 'materials', 'description', 'base_price']):
        product_data = {
            'title': data.get('title'),
            'category_id': data.get('category_id'),
            'category_name': data.get('category_name'),
            'materials': data.get('materials'),
            'description': data.get('description'),
            'base_price': data.get('base_price'),
        }

    # If cost inputs were provided at top level
    if not cost_overrides:
        cost_keys = ['material_cost', 'labor_hours', 'hourly_rate', 'packaging_cost', 'other_cost', 'desired_margin_percent']
        if any(k in data for k in cost_keys):
            cost_overrides = {k: data[k] for k in cost_keys if k in data}

    result, status_code = PricingAnalysisService.analyze_product_pricing(
        artisan_user_id,
        product_id=product_id,
        product_data=product_data,
        cost_overrides=cost_overrides,
        language=language
    )
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/pricing/costs', methods=['PUT'])
@role_required('artisan')
def update_product_pricing_costs(product_id):
    """
    PUT /api/artisan/products/<product_id>/pricing/costs
    Updates cost inputs and recalculates recommendations immediately.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    language = data.get('language', 'en')
    result, status_code = PricingAnalysisService.update_production_costs(
        artisan_user_id, product_id, cost_inputs=data, language=language
    )
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/pricing/confirm', methods=['POST'])
@role_required('artisan')
def confirm_final_price(product_id):
    """
    POST /api/artisan/products/<product_id>/pricing/confirm
    Artisan confirms final selling price, saving it to product listing and catalog.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    confirmed_price = data.get('confirmed_price')

    if confirmed_price is None:
        return jsonify({'status': 'error', 'message': 'confirmed_price is required.'}), 400

    result, status_code = PricingAnalysisService.confirm_final_price(artisan_user_id, product_id, confirmed_price)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/pricing/comparables', methods=['POST'])
@role_required('artisan')
def add_market_comparable(product_id):
    """
    POST /api/artisan/products/<product_id>/pricing/comparables
    Adds an artisan's own observed market benchmark.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    result, status_code = PricingAnalysisService.add_market_comparable(artisan_user_id, product_id, data)
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/pricing/comparables/<benchmark_id>', methods=['DELETE'])
@role_required('artisan')
def delete_market_comparable(product_id, benchmark_id):
    """
    DELETE /api/artisan/products/<product_id>/pricing/comparables/<benchmark_id>
    Removes a comparable benchmark entry.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = PricingAnalysisService.delete_market_comparable(artisan_user_id, product_id, benchmark_id)
    return jsonify(result), status_code


# -------------------------------------------------------------
# Milestone 9: Market Opportunities & Insights Endpoints
# -------------------------------------------------------------
@artisan_bp.route('/market-opportunities', methods=['GET'])
@role_required('artisan')
def get_market_opportunities():
    """
    GET /api/artisan/market-opportunities
    Retrieves filtered directory of verified craft market opportunities
    with summary counts and artisan saved status.
    Query params: category, type, saved_only (true/false), product_id.
    """
    artisan_user_id = get_jwt_identity()
    category = request.args.get('category')
    opp_type = request.args.get('type')
    saved_only = request.args.get('saved_only', 'false').lower() in ('true', '1')
    product_id = request.args.get('product_id')

    result, status_code = MarketOpportunityService.get_all_market_opportunities(
        artisan_user_id,
        category=category,
        opp_type=opp_type,
        saved_only=saved_only,
        product_id=product_id
    )
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/market-opportunities/analyze', methods=['POST'])
@role_required('artisan')
def analyze_product_market_opportunities(product_id):
    """
    POST /api/artisan/products/<product_id>/market-opportunities/analyze
    Analyzes market opportunities, customer segments, demand indicators,
    and generates AI recommendations for a specific product.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    language = data.get('language', 'en')

    result, status_code = MarketOpportunityService.analyze_product_market_opportunities(
        artisan_user_id, product_id, language=language
    )
    return jsonify(result), status_code


@artisan_bp.route('/products/<product_id>/market-opportunities', methods=['GET'])
@role_required('artisan')
def get_product_market_opportunities(product_id):
    """
    GET /api/artisan/products/<product_id>/market-opportunities?lang=te
    Retrieves existing market opportunities and customer segments for a product,
    or runs initial analysis automatically.
    """
    artisan_user_id = get_jwt_identity()
    language = request.args.get('lang', 'en')

    result, status_code = MarketOpportunityService.get_product_market_opportunities(
        artisan_user_id, product_id, language=language
    )
    return jsonify(result), status_code


@artisan_bp.route('/market-opportunities/<opportunity_id>', methods=['GET'])
@role_required('artisan')
def get_opportunity_details(opportunity_id):
    """
    GET /api/artisan/market-opportunities/<opportunity_id>
    Retrieves details of a specific market opportunity with artisan's saved state.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = MarketOpportunityService.get_opportunity_details(artisan_user_id, opportunity_id)
    return jsonify(result), status_code


@artisan_bp.route('/market-opportunities/<opportunity_id>/save', methods=['POST'])
@role_required('artisan')
def save_artisan_opportunity(opportunity_id):
    """
    POST /api/artisan/market-opportunities/<opportunity_id>/save
    Bookmarks a market opportunity for the artisan with optional product_id and notes.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    product_id = data.get('product_id')
    notes = data.get('notes')

    result, status_code = MarketOpportunityService.save_artisan_opportunity(
        artisan_user_id, opportunity_id, product_id=product_id, notes=notes
    )
    return jsonify(result), status_code


@artisan_bp.route('/market-opportunities/<opportunity_id>/save', methods=['DELETE'])
@role_required('artisan')
def unsave_artisan_opportunity(opportunity_id):
    """
    DELETE /api/artisan/market-opportunities/<opportunity_id>/save
    Removes a bookmarked market opportunity for the artisan.
    """
    artisan_user_id = get_jwt_identity()
    result, status_code = MarketOpportunityService.unsave_artisan_opportunity(artisan_user_id, opportunity_id)
    return jsonify(result), status_code


@artisan_bp.route('/market-opportunities/<opportunity_id>/status', methods=['PATCH', 'PUT', 'POST'])
@role_required('artisan')
def update_opportunity_status(opportunity_id):
    """
    PATCH /api/artisan/market-opportunities/<opportunity_id>/status
    Updates opportunity status: 'saved', 'explored', 'applied', 'completed'.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    status = data.get('status')
    if not status:
        return jsonify({'status': 'error', 'message': 'status field is required.'}), 400

    result, status_code = MarketOpportunityService.update_opportunity_status(
        artisan_user_id, opportunity_id, status=status
    )
    return jsonify(result), status_code


@artisan_bp.route('/market-insights', methods=['GET'])
@role_required('artisan')
def get_portfolio_market_insights():
    """
    GET /api/artisan/market-insights?lang=te
    Retrieves aggregated craft demand indicators, seasonal calendars,
    and regional synergies across the artisan's entire catalog.
    """
    artisan_user_id = get_jwt_identity()
    language = request.args.get('lang', 'en')
    result, status_code = MarketOpportunityService.get_portfolio_market_insights(artisan_user_id, language=language)
    return jsonify(result), status_code


@artisan_bp.route('/market-insights/refresh', methods=['POST'])
@role_required('artisan')
def refresh_portfolio_market_insights():
    """
    POST /api/artisan/market-insights/refresh
    Refreshes aggregated portfolio market insights.
    """
    artisan_user_id = get_jwt_identity()
    data = request.get_json(silent=True) or {}
    language = data.get('language', 'en')
    result, status_code = MarketOpportunityService.get_portfolio_market_insights(artisan_user_id, language=language)
    return jsonify(result), status_code



