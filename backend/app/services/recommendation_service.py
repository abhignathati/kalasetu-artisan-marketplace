"""
Recommendation and matching engine service for buyer-artisan linkages.
Milestone 13: Intelligent Buyer-Artisan Matching & Recommendation System.
"""
from datetime import datetime, timezone
from sqlalchemy.orm import joinedload
from sqlalchemy import or_, and_, desc, func
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category
from app.models.order import Order
from app.models.enquiry import BuyerEnquiry
from app.models.recommendation import BuyerPreference, ProductInteraction, RecommendationFeedback
from app.utils.validators import is_valid_uuid


class RecommendationService:
    """Intelligent recommendation, ranking, and transparent matching service."""

    DEFAULT_WEIGHTS = {
        'category': 30,
        'product_preference': 25,
        'location': 15,
        'price': 15,
        'availability': 10,
        'language': 5,
    }

    @classmethod
    def get_buyer_profile(cls, buyer_id: str = None) -> dict:
        """
        Builds a comprehensive profile combining explicit preferences and inferred behavioral signals.
        """
        profile = {
            'buyer_id': buyer_id,
            'categories': set(),
            'craft_types': set(),
            'states': set(),
            'languages': {'en'},
            'min_price': None,
            'max_price': None,
            'dismissed_product_ids': set(),
            'dismissed_artisan_ids': set(),
            'favourite_product_ids': set(),
            'past_keywords': set(),
            'has_explicit_preferences': False,
            'has_interaction_history': False,
        }

        if not buyer_id or not is_valid_uuid(buyer_id):
            return profile

        # 1. Load user language & basic info
        buyer_user = db.session.get(User, buyer_id)
        if buyer_user and buyer_user.preferred_language:
            profile['languages'].add(buyer_user.preferred_language.lower())

        # 2. Explicit Preferences
        pref = BuyerPreference.query.filter_by(buyer_id=buyer_id).first()
        if pref:
            profile['has_explicit_preferences'] = True
            if pref.preferred_categories:
                profile['categories'].update(c.strip() for c in pref.preferred_categories if isinstance(c, str))
            if pref.preferred_craft_types:
                profile['craft_types'].update(ct.strip() for ct in pref.preferred_craft_types if isinstance(ct, str))
            if pref.preferred_states:
                profile['states'].update(st.strip() for st in pref.preferred_states if isinstance(st, str))
            if pref.preferred_languages:
                profile['languages'].update(l.strip().lower() for l in pref.preferred_languages if isinstance(l, str))
            if pref.min_price is not None:
                profile['min_price'] = float(pref.min_price)
            if pref.max_price is not None:
                profile['max_price'] = float(pref.max_price)

        # 3. Dismissed and favourite feedback (anti-recommendation filter)
        feedbacks = RecommendationFeedback.query.filter_by(buyer_id=buyer_id).all()
        for fb in feedbacks:
            if fb.feedback_type == 'dismissed':
                if fb.product_id:
                    profile['dismissed_product_ids'].add(str(fb.product_id))
                if fb.artisan_id:
                    profile['dismissed_artisan_ids'].add(str(fb.artisan_id))
            elif fb.feedback_type == 'favourite' and fb.product_id:
                profile['favourite_product_ids'].add(str(fb.product_id))

        # 4. Inferred preferences from past purchases (Orders)
        past_orders = Order.query.filter_by(buyer_id=buyer_id).all()
        if past_orders:
            profile['has_interaction_history'] = True
            order_prices = []
            for ord_item in past_orders:
                order_prices.append(float(ord_item.unit_price))
                if ord_item.product:
                    if ord_item.product.category:
                        profile['categories'].add(ord_item.product.category.name)
                    if ord_item.product.tags:
                        profile['past_keywords'].update(ord_item.product.tags)
                if ord_item.artisan and ord_item.artisan.artisan_profile:
                    art_prof = ord_item.artisan.artisan_profile
                    if art_prof.state:
                        profile['states'].add(art_prof.state)
                    if art_prof.craft_category:
                        profile['categories'].add(art_prof.craft_category)

            # Infer budget range if not explicitly set
            if profile['min_price'] is None and order_prices:
                profile['min_price'] = max(0.0, min(order_prices) * 0.7)
            if profile['max_price'] is None and order_prices:
                profile['max_price'] = max(order_prices) * 1.5

        # 5. Inferred preferences from past enquiries
        past_enquiries = BuyerEnquiry.query.filter_by(buyer_id=buyer_id).all()
        if past_enquiries:
            profile['has_interaction_history'] = True
            for enq in past_enquiries:
                if enq.product and enq.product.category:
                    profile['categories'].add(enq.product.category.name)
                if enq.artisan and enq.artisan.artisan_profile and enq.artisan.artisan_profile.state:
                    profile['states'].add(enq.artisan.artisan_profile.state)

        # 6. Inferred preferences from interactions (views, favourites)
        interactions = ProductInteraction.query.filter_by(user_id=buyer_id).order_by(ProductInteraction.created_at.desc()).limit(50).all()
        if interactions:
            profile['has_interaction_history'] = True
            for inter in interactions:
                if inter.product and inter.product.category:
                    profile['categories'].add(inter.product.category.name)
                if inter.product and inter.product.tags:
                    profile['past_keywords'].update(inter.product.tags[:3])

        return profile

    @classmethod
    def score_product(cls, product: Product, buyer_profile: dict, weights: dict = None) -> tuple[int, dict, list[str]]:
        """
        Calculates a transparent 0-100 match score and human-readable reasons for a product.
        """
        w = weights or cls.DEFAULT_WEIGHTS
        score_breakdown = {
            'category_match': 0,
            'product_preference': 0,
            'location_relevance': 0,
            'price_preference': 0,
            'product_availability': 0,
            'language_preference': 0,
        }
        reasons = []

        category_name = product.category.name if product.category else ''
        artisan_user = product.artisan
        artisan_profile = artisan_user.artisan_profile if artisan_user else None
        artisan_state = artisan_profile.state if artisan_profile else None
        artisan_craft = artisan_profile.craft_category if artisan_profile else None

        # 1. Category Match (up to 30)
        max_cat = w.get('category', 30)
        has_cat_pref = bool(buyer_profile['categories'])
        if has_cat_pref:
            # Exact category name or artisan craft category
            if category_name in buyer_profile['categories'] or artisan_craft in buyer_profile['categories']:
                score_breakdown['category_match'] = max_cat
                reasons.append(f"Matches your interest in {category_name or artisan_craft}")
            else:
                # Check for substring / fuzzy category match
                matched_cat = next((c for c in buyer_profile['categories'] if c.lower() in category_name.lower() or category_name.lower() in c.lower()), None)
                if matched_cat:
                    score_breakdown['category_match'] = int(max_cat * 0.7)
                    reasons.append(f"Related to your preferred category ({matched_cat})")
        else:
            # Neutral baseline for general discovery
            score_breakdown['category_match'] = int(max_cat * 0.5)

        # 2. Product Preference Match (up to 25)
        max_pref = w.get('product_preference', 25)
        pref_crafts = buyer_profile['craft_types']
        past_keys = buyer_profile['past_keywords']

        matched_attributes = []
        if pref_crafts and product.title:
            for ct in pref_crafts:
                if ct.lower() in product.title.lower():
                    matched_attributes.append(ct)
        if past_keys and product.tags:
            overlap = set(t.lower() for t in product.tags).intersection(k.lower() for k in past_keys)
            matched_attributes.extend(list(overlap))

        if matched_attributes:
            ratio = min(1.0, len(matched_attributes) / 2.0)
            score_breakdown['product_preference'] = int(max_pref * ratio)
            reasons.append(f"Craft style matches your preferences ({matched_attributes[0]})")
        elif buyer_profile['has_explicit_preferences'] or buyer_profile['has_interaction_history']:
            score_breakdown['product_preference'] = int(max_pref * 0.2)
        else:
            # Baseline for curated crafts
            score_breakdown['product_preference'] = int(max_pref * 0.5)

        # 3. Location Relevance (up to 15)
        max_loc = w.get('location', 15)
        preferred_states = buyer_profile['states']
        if preferred_states and artisan_state:
            if any(st.lower() == artisan_state.lower() for st in preferred_states):
                score_breakdown['location_relevance'] = max_loc
                reasons.append(f"Handcrafted in your preferred craft region ({artisan_state})")
            else:
                score_breakdown['location_relevance'] = 0
        elif not preferred_states and artisan_state:
            # General regional heritage discovery
            score_breakdown['location_relevance'] = int(max_loc * 0.6)
            reasons.append(f"Authentic regional craft from {artisan_state}")
        else:
            score_breakdown['location_relevance'] = int(max_loc * 0.4)

        # 4. Price Preference Match (up to 15)
        max_price_w = w.get('price', 15)
        min_p = buyer_profile['min_price']
        max_p = buyer_profile['max_price']
        base_price = float(product.base_price) if product.base_price is not None else 0.0

        if min_p is not None and max_p is not None and max_p >= min_p:
            if min_p <= base_price <= max_p:
                score_breakdown['price_preference'] = max_price_w
                reasons.append(f"Fair living-wage price (₹{base_price:,.0f}) fits within your target budget")
            elif (min_p * 0.8) <= base_price <= (max_p * 1.25):
                score_breakdown['price_preference'] = int(max_price_w * 0.6)
                reasons.append(f"Priced close to your desired range (₹{base_price:,.0f})")
            else:
                score_breakdown['price_preference'] = 0
        elif max_p is not None:
            if base_price <= max_p:
                score_breakdown['price_preference'] = max_price_w
                reasons.append(f"Affordable craft under your budget limit of ₹{max_p:,.0f}")
            else:
                score_breakdown['price_preference'] = 0
        else:
            # Default baseline
            score_breakdown['price_preference'] = int(max_price_w * 0.65)

        # 5. Product Availability & Stock (up to 10)
        max_avail = w.get('availability', 10)
        stock = product.stock_quantity if product.stock_quantity is not None else 0
        if stock > 0 and product.status in ('cataloged', 'listed'):
            score_breakdown['product_availability'] = max_avail
            reasons.append("Currently in stock and ready to ship directly from artisan")
        else:
            score_breakdown['product_availability'] = 0

        # 6. Language Preference Match (up to 5)
        max_lang = w.get('language', 5)
        buyer_langs = buyer_profile['languages']
        artisan_lang = (artisan_user.preferred_language or 'en').lower() if artisan_user else 'en'
        prod_lang = (product.description_language or 'en').lower()

        if prod_lang in buyer_langs or artisan_lang in buyer_langs:
            score_breakdown['language_preference'] = max_lang
            if prod_lang != 'en':
                reasons.append(f"Catalog description available in {prod_lang.upper()}")
        else:
            score_breakdown['language_preference'] = int(max_lang * 0.4)

        # Total Normalized Score (0-100)
        raw_total = sum(score_breakdown.values())
        total_score = max(0, min(100, raw_total))

        # Ensure at least 1 reason is present
        if not reasons:
            reasons.append("Handcrafted verified artisan creation")

        return total_score, score_breakdown, reasons

    @classmethod
    def score_artisan(cls, artisan_user: User, buyer_profile: dict, weights: dict = None) -> tuple[int, dict, list[str]]:
        """
        Calculates a transparent 0-100 match score and human-readable reasons for an artisan.
        """
        w = weights or cls.DEFAULT_WEIGHTS
        score_breakdown = {
            'category_match': 0,
            'product_preference': 0,
            'location_relevance': 0,
            'price_preference': 0,
            'product_availability': 0,
            'language_preference': 0,
        }
        reasons = []

        profile = artisan_user.artisan_profile
        craft_cat = profile.craft_category if profile else None
        craft_type = profile.craft_type if profile else None
        state = profile.state if profile else None
        artisan_lang = (artisan_user.preferred_language or 'en').lower()

        # Active products summary
        active_products = [p for p in artisan_user.products.all() if p.status in ('cataloged', 'listed')]
        in_stock_products = [p for p in active_products if (p.stock_quantity or 0) > 0]
        avg_price = (sum(float(p.base_price or 0) for p in active_products) / len(active_products)) if active_products else 0.0

        # 1. Category Match (up to 30)
        max_cat = w.get('category', 30)
        if buyer_profile['categories'] and craft_cat:
            if craft_cat in buyer_profile['categories']:
                score_breakdown['category_match'] = max_cat
                reasons.append(f"Master craftsperson in your preferred category ({craft_cat})")
            else:
                score_breakdown['category_match'] = 0
        else:
            score_breakdown['category_match'] = int(max_cat * 0.5)

        # 2. Product Preference / Craft Specialization (up to 25)
        max_pref = w.get('product_preference', 25)
        if craft_type and buyer_profile['craft_types']:
            if any(ct.lower() in craft_type.lower() for ct in buyer_profile['craft_types']):
                score_breakdown['product_preference'] = max_pref
                reasons.append(f"Specializes in {craft_type}")
            else:
                score_breakdown['product_preference'] = int(max_pref * 0.3)
        else:
            # Award points based on active catalog size and experience
            exp_ratio = min(1.0, (profile.years_of_experience or 5) / 20.0) if profile else 0.5
            score_breakdown['product_preference'] = int(max_pref * 0.5 * exp_ratio) + int(max_pref * 0.2)
            if profile and profile.years_of_experience:
                reasons.append(f"{profile.years_of_experience} years of heritage craft mastery")

        # 3. Location Relevance (up to 15)
        max_loc = w.get('location', 15)
        if buyer_profile['states'] and state:
            if any(st.lower() == state.lower() for st in buyer_profile['states']):
                score_breakdown['location_relevance'] = max_loc
                reasons.append(f"Workshop based in your preferred craft region ({state})")
            else:
                score_breakdown['location_relevance'] = 0
        elif state:
            score_breakdown['location_relevance'] = int(max_loc * 0.6)
            reasons.append(f"Authentic master artisan from {state}")
        else:
            score_breakdown['location_relevance'] = int(max_loc * 0.3)

        # 4. Price Preference Match (up to 15)
        max_price_w = w.get('price', 15)
        min_p = buyer_profile['min_price']
        max_p = buyer_profile['max_price']
        if min_p is not None and max_p is not None and avg_price > 0:
            if min_p <= avg_price <= max_p:
                score_breakdown['price_preference'] = max_price_w
                reasons.append(f"Craft collection average (₹{avg_price:,.0f}) matches your budget")
            else:
                score_breakdown['price_preference'] = int(max_price_w * 0.4)
        else:
            score_breakdown['price_preference'] = int(max_price_w * 0.6)

        # 5. Product Availability (up to 10)
        max_avail = w.get('availability', 10)
        if len(in_stock_products) > 0:
            score_breakdown['product_availability'] = max_avail
            reasons.append(f"{len(in_stock_products)} handcrafted items currently ready to purchase")
        elif len(active_products) > 0:
            score_breakdown['product_availability'] = int(max_avail * 0.5)
            reasons.append("Crafts available for direct custom commission")
        else:
            score_breakdown['product_availability'] = 0

        # 6. Language Preference Match (up to 5)
        max_lang = w.get('language', 5)
        if artisan_lang in buyer_profile['languages']:
            score_breakdown['language_preference'] = max_lang
            if artisan_lang != 'en':
                reasons.append(f"Direct communication available in {artisan_lang.upper()}")
        else:
            score_breakdown['language_preference'] = int(max_lang * 0.4)

        raw_total = sum(score_breakdown.values())
        total_score = max(0, min(100, raw_total))
        if not reasons:
            reasons.append("Verified indigenous craftsperson")

        return total_score, score_breakdown, reasons

    @classmethod
    def get_recommended_products(cls, buyer_id: str = None, params: dict = None) -> tuple[dict, int]:
        """
        Returns ranked and personalized product recommendations with score breakdowns and reasons.
        """
        params = params or {}
        buyer_profile = cls.get_buyer_profile(buyer_id)

        # Query active marketplace products
        query = Product.query.join(User, Product.artisan_id == User.id).filter(
            Product.status.in_(['cataloged', 'listed', 'approved']),
            ~Product.status.in_(['draft', 'rejected', 'archived', 'flagged', 'pending_approval']),
            User.role == 'artisan',
            User.is_active.is_(True),
            Product.is_demo.is_(False),
            Product.title.isnot(None),
            func.trim(Product.title) != '',
            Product.base_price.isnot(None),
            Product.base_price > 0,
            or_(
                Product.image_url.isnot(None),
                Product.description.isnot(None),
                Product.voice_description.isnot(None),
                Product.category_id.isnot(None)
            )
        ).options(
            joinedload(Product.category),
            joinedload(Product.artisan).joinedload(User.artisan_profile)
        )

        # Exclude buyer's own products
        if buyer_id:
            query = query.filter(Product.artisan_id != buyer_id)

        # Exclude products buyer dismissed
        if buyer_profile['dismissed_product_ids']:
            query = query.filter(~Product.id.in_(list(buyer_profile['dismissed_product_ids'])))

        # Query Filters (explicit query overrides)
        category_filter = (params.get('category') or '').strip()
        if category_filter:
            query = query.join(Product.category).filter(
                or_(Category.name.ilike(f"%{category_filter}%"), Product.title.ilike(f"%{category_filter}%"))
            )

        state_filter = (params.get('state') or '').strip()
        if state_filter:
            query = query.join(Product.artisan).join(User.artisan_profile).filter(
                ArtisanProfile.state.ilike(f"%{state_filter}%")
            )

        try:
            min_price_arg = float(params.get('min_price')) if params.get('min_price') is not None else None
            if min_price_arg is not None:
                query = query.filter(Product.base_price >= min_price_arg)
        except (ValueError, TypeError):
            pass

        try:
            max_price_arg = float(params.get('max_price')) if params.get('max_price') is not None else None
            if max_price_arg is not None:
                query = query.filter(Product.base_price <= max_price_arg)
        except (ValueError, TypeError):
            pass

        available_only = str(params.get('in_stock', 'false')).lower() in ('true', '1', 'yes')
        if available_only:
            query = query.filter(Product.stock_quantity > 0)

        # Fetch candidate products (up to 300 for scoring and ranking)
        candidate_products = query.order_by(Product.created_at.desc()).limit(300).all()

        scored_items = []
        for prod in candidate_products:
            score, breakdown, reasons = cls.score_product(prod, buyer_profile)
            is_favourite = str(prod.id) in buyer_profile['favourite_product_ids']
            scored_items.append({
                'product': prod.to_dict(),
                'artisan': {
                    'id': str(prod.artisan.id),
                    'full_name': prod.artisan.full_name,
                    'state': prod.artisan.artisan_profile.state if prod.artisan.artisan_profile else None,
                    'district': prod.artisan.artisan_profile.district if prod.artisan.artisan_profile else None,
                    'craft_category': prod.artisan.artisan_profile.craft_category if prod.artisan.artisan_profile else None,
                } if prod.artisan else None,
                'match_score': score,
                'score_breakdown': breakdown,
                'match_reasons': reasons,
                'is_favourite': is_favourite,
            })

        # Rank by match score descending, then by creation date
        scored_items.sort(key=lambda item: (item['match_score'], item['product']['created_at'] or ''), reverse=True)

        # Pagination
        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(50, max(1, int(params.get('per_page', 12))))
        except (ValueError, TypeError):
            per_page = 12

        total = len(scored_items)
        start = (page - 1) * per_page
        end = start + per_page
        paginated_items = scored_items[start:end]
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(paginated_items),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'scoring_weights': cls.DEFAULT_WEIGHTS,
            'recommendations': paginated_items
        }, 200

    @classmethod
    def get_recommended_artisans(cls, buyer_id: str = None, params: dict = None) -> tuple[dict, int]:
        """
        Recommends master artisans matched to buyer preferences, craft affinity, and geographical heritage.
        """
        params = params or {}
        buyer_profile = cls.get_buyer_profile(buyer_id)

        # Query active verified artisans with profile
        query = User.query.filter(
            User.role == 'artisan',
            User.is_active.is_(True)
        ).join(User.artisan_profile).options(
            joinedload(User.artisan_profile)
        )

        # Exclude self
        if buyer_id:
            query = query.filter(User.id != buyer_id)

        # Exclude dismissed artisans
        if buyer_profile['dismissed_artisan_ids']:
            query = query.filter(~User.id.in_(list(buyer_profile['dismissed_artisan_ids'])))

        craft_filter = (params.get('craft_category') or '').strip()
        if craft_filter:
            query = query.filter(
                or_(ArtisanProfile.craft_category.ilike(f"%{craft_filter}%"), ArtisanProfile.craft_type.ilike(f"%{craft_filter}%"))
            )

        state_filter = (params.get('state') or '').strip()
        if state_filter:
            query = query.filter(ArtisanProfile.state.ilike(f"%{state_filter}%"))

        candidates = query.order_by(User.created_at.desc()).limit(300).all()

        scored_artisans = []
        for artisan in candidates:
            score, breakdown, reasons = cls.score_artisan(artisan, buyer_profile)
            prof = artisan.artisan_profile
            active_prods = [p for p in artisan.products.all() if p.status in ('cataloged', 'listed', 'approved') and not getattr(p, 'is_demo', False) and p.status not in ('draft', 'rejected', 'archived', 'flagged', 'pending_approval')]
            in_stock = [p for p in active_prods if (p.stock_quantity or 0) > 0]

            scored_artisans.append({
                'artisan': {
                    'id': str(artisan.id),
                    'full_name': artisan.full_name,
                    'craft_type': prof.craft_type if prof else None,
                    'craft_category': prof.craft_category if prof else None,
                    'state': prof.state if prof else None,
                    'district': prof.district if prof else None,
                    'village_or_town': prof.village_or_town if prof else None,
                    'years_of_experience': prof.years_of_experience if prof else 0,
                    'bio': prof.bio if prof else None,
                    'preferred_language': artisan.preferred_language or 'en',
                    'active_products_count': len(active_prods),
                    'in_stock_products_count': len(in_stock),
                    'sample_products': [p.to_dict() for p in active_prods[:3]],
                },
                'match_score': score,
                'score_breakdown': breakdown,
                'match_reasons': reasons,
            })

        scored_artisans.sort(key=lambda a: a['match_score'], reverse=True)

        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1
        try:
            per_page = min(50, max(1, int(params.get('per_page', 8))))
        except (ValueError, TypeError):
            per_page = 8

        total = len(scored_artisans)
        start = (page - 1) * per_page
        end = start + per_page
        paginated_artisans = scored_artisans[start:end]
        total_pages = max(1, (total + per_page - 1) // per_page)

        return {
            'status': 'success',
            'count': len(paginated_artisans),
            'pagination': {
                'total': total,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages
            },
            'scoring_weights': cls.DEFAULT_WEIGHTS,
            'artisans': paginated_artisans
        }, 200

    @classmethod
    def match_artisans(cls, buyer_id: str = None, params: dict = None) -> tuple[dict, int]:
        """
        Public / buyer artisan discovery and faceted matching search with multi-attribute filtering.
        """
        return cls.get_recommended_artisans(buyer_id=buyer_id, params=params)

    @classmethod
    def match_products(cls, buyer_id: str = None, params: dict = None) -> tuple[dict, int]:
        """
        Faceted product matching query with scoring and filtering.
        """
        return cls.get_recommended_products(buyer_id=buyer_id, params=params)

    @classmethod
    def record_feedback(cls, buyer_id: str, data: dict) -> tuple[dict, int]:
        """
        Persists buyer feedback (favourite, dismissed, relevant, not_relevant) to improve recommendations.
        """
        feedback_type = (data.get('feedback_type') or '').strip().lower()
        if feedback_type not in RecommendationFeedback.VALID_FEEDBACK:
            return {
                'status': 'error',
                'message': f"Invalid feedback type '{feedback_type}'. Allowed: {', '.join(RecommendationFeedback.VALID_FEEDBACK)}."
            }, 400

        product_id = data.get('product_id')
        artisan_id = data.get('artisan_id')

        if not product_id and not artisan_id:
            return {
                'status': 'error',
                'message': 'Either product_id or artisan_id must be provided for feedback.'
            }, 400

        if product_id and not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        if artisan_id and not is_valid_uuid(artisan_id):
            return {'status': 'error', 'message': 'Invalid artisan ID format.'}, 400

        # Check existing to prevent duplicates
        existing_query = RecommendationFeedback.query.filter_by(
            buyer_id=buyer_id,
            feedback_type=feedback_type
        )
        if product_id:
            existing_query = existing_query.filter_by(product_id=product_id)
        if artisan_id:
            existing_query = existing_query.filter_by(artisan_id=artisan_id)

        feedback = existing_query.first()
        now = datetime.now(timezone.utc)

        if not feedback:
            feedback = RecommendationFeedback(
                buyer_id=buyer_id,
                product_id=product_id or None,
                artisan_id=artisan_id or None,
                feedback_type=feedback_type,
                notes=data.get('notes'),
                created_at=now
            )
            db.session.add(feedback)
        else:
            feedback.notes = data.get('notes') or feedback.notes
            feedback.created_at = now

        # Also log interaction if it's product feedback
        if product_id:
            interaction = ProductInteraction(
                user_id=buyer_id,
                product_id=product_id,
                interaction_type=feedback_type,
                interaction_metadata={'source': 'recommendation_card'},
                created_at=now
            )
            db.session.add(interaction)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': f"Recommendation feedback '{feedback_type}' recorded successfully.",
                'feedback': feedback.to_dict()
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to save feedback: {str(e)}'}, 500

    @classmethod
    def get_buyer_favourites(cls, buyer_id: str, params: dict = None) -> tuple[dict, int]:
        """Returns list of products favourited by the buyer."""
        params = params or {}
        query = RecommendationFeedback.query.filter_by(
            buyer_id=buyer_id,
            feedback_type='favourite'
        ).filter(RecommendationFeedback.product_id.isnot(None))\
         .order_by(RecommendationFeedback.created_at.desc())

        feedbacks = query.all()
        products = []
        for fb in feedbacks:
            if fb.product and fb.product.status in ('cataloged', 'listed'):
                p_dict = fb.product.to_dict()
                p_dict['favourited_at'] = fb.created_at.isoformat() if fb.created_at else None
                products.append(p_dict)

        return {
            'status': 'success',
            'count': len(products),
            'favourites': products
        }, 200

    @classmethod
    def get_buyer_preferences(cls, buyer_id: str) -> tuple[dict, int]:
        """Retrieves explicit preferences for a buyer."""
        pref = BuyerPreference.query.filter_by(buyer_id=buyer_id).first()
        if not pref:
            return {
                'status': 'success',
                'preferences': {
                    'buyer_id': buyer_id,
                    'preferred_categories': [],
                    'preferred_craft_types': [],
                    'preferred_states': [],
                    'preferred_languages': ['en'],
                    'min_price': None,
                    'max_price': None,
                }
            }, 200

        return {
            'status': 'success',
            'preferences': pref.to_dict()
        }, 200

    @classmethod
    def update_buyer_preferences(cls, buyer_id: str, data: dict) -> tuple[dict, int]:
        """Updates or creates explicit preferences for a buyer."""
        pref = BuyerPreference.query.filter_by(buyer_id=buyer_id).first()
        now = datetime.now(timezone.utc)

        categories = data.get('preferred_categories') or []
        craft_types = data.get('preferred_craft_types') or []
        states = data.get('preferred_states') or []
        languages = data.get('preferred_languages') or ['en']
        min_price = data.get('min_price')
        max_price = data.get('max_price')

        if not pref:
            pref = BuyerPreference(
                buyer_id=buyer_id,
                preferred_categories=categories,
                preferred_craft_types=craft_types,
                preferred_states=states,
                preferred_languages=languages,
                min_price=float(min_price) if min_price is not None else None,
                max_price=float(max_price) if max_price is not None else None,
                created_at=now,
                updated_at=now
            )
            db.session.add(pref)
        else:
            pref.preferred_categories = categories
            pref.preferred_craft_types = craft_types
            pref.preferred_states = states
            pref.preferred_languages = languages
            pref.min_price = float(min_price) if min_price is not None else None
            pref.max_price = float(max_price) if max_price is not None else None
            pref.updated_at = now

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Buyer preferences updated successfully.',
                'preferences': pref.to_dict()
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to update preferences: {str(e)}'}, 500

    @classmethod
    def record_interaction(cls, user_id: str = None, product_id: str = None, interaction_type: str = 'view', metadata: dict = None) -> tuple[dict, int]:
        """Records product views or clicks for implicit preference modeling."""
        if not product_id or not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Valid product ID is required.'}, 400

        if user_id and not is_valid_uuid(user_id):
            return {'status': 'error', 'message': 'Invalid user ID format.'}, 400

        now = datetime.now(timezone.utc)
        interaction = ProductInteraction(
            user_id=user_id,
            product_id=product_id,
            interaction_type=interaction_type,
            interaction_metadata=metadata or {},
            created_at=now
        )
        db.session.add(interaction)
        try:
            db.session.commit()
            return {'status': 'success', 'interaction': interaction.to_dict()}, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': str(e)}, 500
