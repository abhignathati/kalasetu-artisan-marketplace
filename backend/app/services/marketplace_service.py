"""
Marketplace Service for public product discovery, search, filtering,
and public artisan storefronts.
Milestone 10: Product Marketplace.
"""
from datetime import datetime, timezone
from sqlalchemy import or_, and_, func
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category, ProductCatalog, ProductPricingAnalysis
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.notification import Notification
from app.utils.validators import is_valid_uuid


class MarketplaceService:
    """Public marketplace catalog queries, filtering, and safe storefront aggregation."""

    # Publicly visible product statuses in PostgreSQL products_status_check
    PUBLIC_STATUSES = ['listed', 'approved', 'cataloged']
    EXCLUDED_STATUSES = ['draft', 'rejected', 'archived', 'flagged', 'pending_approval']

    @classmethod
    def _build_public_products_query(cls):
        """
        Base query enforcing all product marketplace visibility rules:
        - Real product record in PostgreSQL
        - Product has status in ('listed', 'approved', 'cataloged')
        - Strictly excludes draft, rejected, archived, flagged, pending_approval
        - Belongs to a valid, active artisan user (role == 'artisan', is_active == True)
        - Excludes demo-only / test items (is_demo == False)
        - Has required product information (title non-empty, base_price > 0)
        - Has valid image or description details
        """
        query = Product.query.join(User, Product.artisan_id == User.id)
        query = query.filter(
            Product.status.in_(cls.PUBLIC_STATUSES),
            ~Product.status.in_(cls.EXCLUDED_STATUSES),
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
                Product.voice_description.isnot(None)
            )
        )
        return query

    # Multilingual synonyms for crafts & categories across Telugu, Hindi, and English
    MULTILINGUAL_CRAFT_SYNONYMS = {
        'చేనేత': 'Handloom',
        'ఇక్కత్': 'Ikat',
        'వస్త్రాలు': 'Textiles',
        'పట్టు': 'Silk',
        'కుండ': 'Pottery',
        'కుండల': 'Pottery',
        'మట్టి': 'Pottery',
        'ఆభరణాలు': 'Jewellery',
        'చెక్క': 'Woodcraft',
        'వెదురు': 'Bamboo',
        'జనపనార': 'Jute',
        'గృహాలంకరణ': 'Home Decor',
        'హత్కర్ఘా': 'Handloom',
        'हथकरघा': 'Handloom',
        'इकत': 'Ikat',
        'वस्त्र': 'Textiles',
        'रेशम': 'Silk',
        'मिट्टी': 'Pottery',
        'बर्तन': 'Pottery',
        'पॉटरी': 'Pottery',
        'आभूषण': 'Jewellery',
        'गहने': 'Jewellery',
        'काष्ठकला': 'Woodcraft',
        'लकड़ी': 'Woodcraft',
        'बांस': 'Bamboo',
        'जूट': 'Jute',
        'गृह सज्जा': 'Home Decor',
    }

    @classmethod
    def get_public_products(cls, params: dict) -> tuple[dict, int]:
        """
        Retrieves paginated, filtered, and sorted published artisan products.
        SQL injection safe via SQLAlchemy parameter binding.
        """
        # Base query: Only approved / publicly published products meeting all platform rules
        query = cls._build_public_products_query()

        # Join Artisan Profile & Category for filtering and location info
        query = query.outerjoin(ArtisanProfile, User.id == ArtisanProfile.user_id)
        query = query.outerjoin(Category, Product.category_id == Category.id)

        # 1. Search Query (q): Title, Description, Story, Category, Craft Type, Artisan Name
        q = (params.get('q') or '').strip()
        if q:
            search_pattern = f"%{q}%"
            search_conditions = [
                Product.title.ilike(search_pattern),
                Product.description.ilike(search_pattern),
                Product.story.ilike(search_pattern),
                Category.name.ilike(search_pattern),
                ArtisanProfile.craft_type.ilike(search_pattern),
                User.full_name.ilike(search_pattern),
            ]
            # Multilingual semantic category and craft expansion for Telugu & Hindi
            for term, eng_synonym in cls.MULTILINGUAL_CRAFT_SYNONYMS.items():
                if term in q:
                    eng_pattern = f"%{eng_synonym}%"
                    search_conditions.extend([
                        Category.name.ilike(eng_pattern),
                        Product.title.ilike(eng_pattern),
                        ArtisanProfile.craft_type.ilike(eng_pattern),
                    ])
            query = query.filter(or_(*search_conditions))

        # 2. Category Filter
        category = (params.get('category') or '').strip()
        if category and category.lower() not in ('all', 'all crafts'):
            # Match by name or ID (with multilingual mapping)
            mapped_cat = cls.MULTILINGUAL_CRAFT_SYNONYMS.get(category, category)
            if mapped_cat.isdigit():
                query = query.filter(Product.category_id == int(mapped_cat))
            else:
                query = query.filter(Category.name.ilike(f"%{mapped_cat}%"))

        # 3. Craft Type Filter
        craft_type = (params.get('craft_type') or '').strip()
        if craft_type and craft_type.lower() != 'all':
            query = query.filter(ArtisanProfile.craft_type.ilike(f"%{craft_type}%"))

        # 4. State / Region Filter
        region = (params.get('region') or params.get('state') or '').strip()
        if region and region.lower() != 'all':
            query = query.filter(
                or_(
                    ArtisanProfile.state.ilike(f"%{region}%"),
                    ArtisanProfile.district.ilike(f"%{region}%"),
                    ArtisanProfile.community_or_region.ilike(f"%{region}%")
                )
            )

        # 5. Material Filter
        material = (params.get('material') or '').strip()
        if material and material.lower() != 'all':
            query = query.filter(Product.materials.any(material))

        # 6. Price Range Filters (based on confirmed selling price / base_price)
        min_price = params.get('min_price')
        if min_price is not None and str(min_price).strip() != '':
            try:
                min_p = float(min_price)
                query = query.filter(Product.base_price >= min_p)
            except ValueError:
                pass

        max_price = params.get('max_price')
        if max_price is not None and str(max_price).strip() != '':
            try:
                max_p = float(max_price)
                query = query.filter(Product.base_price <= max_p)
            except ValueError:
                pass

        # 7. Sorting
        sort = (params.get('sort') or 'newest').strip().lower()
        if sort == 'price_asc':
            query = query.order_by(Product.base_price.asc().nullslast())
        elif sort == 'price_desc':
            query = query.order_by(Product.base_price.desc().nullslast())
        elif sort == 'title_asc':
            query = query.order_by(Product.title.asc())
        else:  # 'newest' is default
            query = query.order_by(Product.created_at.desc())

        # 8. Pagination
        try:
            page = max(1, int(params.get('page', 1)))
        except (ValueError, TypeError):
            page = 1

        try:
            per_page = min(50, max(1, int(params.get('per_page', 12))))
        except (ValueError, TypeError):
            per_page = 12

        total_count = query.count()
        offset = (page - 1) * per_page
        items = query.offset(offset).limit(per_page).all()

        target_lang = (params.get('lang') or 'en').lower().strip()
        products_data = []
        for p in items:
            p_dict = p.to_dict()
            # If a language-specific catalog exists, use it for localized fields
            if target_lang != 'en':
                cat = p.catalogs.filter_by(language=target_lang).first()
                if cat:
                    p_dict['title'] = cat.title or p_dict['title']
                    p_dict['description'] = cat.description or p_dict['description']
                    p_dict['story'] = cat.story or p_dict['story']
                    if cat.craft_category:
                        p_dict['category_name'] = cat.craft_category
                    if cat.materials:
                        p_dict['materials'] = cat.materials
                    if cat.dimensions:
                        p_dict['dimensions'] = cat.dimensions

            # Attach safe public artisan info
            artisan_user = p.artisan
            artisan_profile = artisan_user.artisan_profile if artisan_user else None
            p_dict['artisan'] = {
                'id': str(artisan_user.id) if artisan_user else None,
                'full_name': artisan_user.full_name if artisan_user else 'Master Artisan',
                'state': artisan_profile.state if artisan_profile else None,
                'district': artisan_profile.district if artisan_profile else None,
                'craft_type': artisan_profile.craft_type if artisan_profile else None,
            }
            products_data.append(p_dict)

        total_pages = (total_count + per_page - 1) // per_page if total_count > 0 else 1

        return {
            'status': 'success',
            'data': products_data,
            'products': products_data,
            'pagination': {
                'total': total_count,
                'page': page,
                'per_page': per_page,
                'total_pages': total_pages,
                'has_next': page < total_pages,
                'has_prev': page > 1,
            },
            'filters_applied': {
                'q': q,
                'category': category,
                'craft_type': craft_type,
                'region': region,
                'material': material,
                'min_price': min_price,
                'max_price': max_price,
                'sort': sort,
            }
        }, 200

    @classmethod
    def get_featured_products(cls, limit: int = 6) -> tuple[dict, int]:
        """Returns featured published products with images and AI catalogs."""
        query = cls._build_public_products_query().filter(
            Product.image_url.isnot(None),
            func.trim(Product.image_url) != ''
        )
        products = query.order_by(Product.created_at.desc()).limit(limit).all()

        results = []
        for p in products:
            p_dict = p.to_dict()
            artisan_user = p.artisan
            artisan_profile = artisan_user.artisan_profile if artisan_user else None
            p_dict['artisan'] = {
                'id': str(artisan_user.id) if artisan_user else None,
                'full_name': artisan_user.full_name if artisan_user else 'Master Artisan',
                'state': artisan_profile.state if artisan_profile else None,
                'district': artisan_profile.district if artisan_profile else None,
            }
            results.append(p_dict)

        return {
            'status': 'success',
            'data': results,
            'featured_products': results
        }, 200

    @classmethod
    def get_categories_with_counts(cls) -> tuple[dict, int]:
        """Returns categories with counts of currently published products."""
        categories = Category.query.all()
        results = []

        base_query = cls._build_public_products_query()
        for c in categories:
            count = base_query.filter(Product.category_id == c.id).count()
            results.append({
                'id': c.id,
                'name': c.name,
                'description': c.description,
                'product_count': count,
            })

        return {
            'status': 'success',
            'data': results,
            'categories': results
        }, 200

    @classmethod
    def get_regions_with_counts(cls) -> tuple[dict, int]:
        """Returns list of distinct states/regions represented by published products."""
        # Query distinct non-null states
        rows = cls._build_public_products_query()\
            .join(ArtisanProfile, User.id == ArtisanProfile.user_id)\
            .filter(ArtisanProfile.state.isnot(None), func.trim(ArtisanProfile.state) != '')\
            .with_entities(ArtisanProfile.state, func.count(Product.id))\
            .group_by(ArtisanProfile.state)\
            .order_by(func.count(Product.id).desc())\
            .all()

        results = [{'state': r[0], 'product_count': r[1]} for r in rows if r[0]]
        return {
            'status': 'success',
            'data': results,
            'regions': results
        }, 200

    @classmethod
    def get_product_details(cls, product_id: str, language: str = 'en') -> tuple[dict, int]:
        """
        Public product details page.
        Includes product specifications, AI-generated catalog story,
        and safe public artisan storefront information.
        """
        if not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, product_id)
        if not product or product.is_demo:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        # Strictly verify product is public / published and not draft/rejected/archived
        if product.status not in cls.PUBLIC_STATUSES or product.status in cls.EXCLUDED_STATUSES:
            return {'status': 'error', 'message': 'This product is currently in draft and not publicly listed.'}, 404

        artisan_user = product.artisan
        if not artisan_user or artisan_user.role != 'artisan' or not artisan_user.is_active:
            return {'status': 'error', 'message': 'Artisan is not active or verified.'}, 404

        # Fetch matching AI catalog
        catalogs = ProductCatalog.query.filter_by(product_id=product.id).all()
        active_catalog = None
        for cat in catalogs:
            if cat.language == language:
                active_catalog = cat
                break
        if not active_catalog and catalogs:
            # Fall back to English or first catalog
            active_catalog = catalogs[0]

        # Safe public artisan storefront info (NEVER expose phone, email, password_hash)
        artisan_user = product.artisan
        artisan_profile = artisan_user.artisan_profile if artisan_user else None

        safe_artisan = {
            'id': str(artisan_user.id) if artisan_user else None,
            'full_name': artisan_user.full_name if artisan_user else 'Master Artisan',
            'state': artisan_profile.state if artisan_profile else None,
            'district': artisan_profile.district if artisan_profile else None,
            'village_or_town': artisan_profile.village_or_town if artisan_profile else None,
            'community_or_region': artisan_profile.community_or_region if artisan_profile else None,
            'craft_category': artisan_profile.craft_category if artisan_profile else (product.category.name if product.category else None),
            'craft_type': artisan_profile.craft_type if artisan_profile else None,
            'years_of_experience': artisan_profile.years_of_experience if artisan_profile else 0,
            'bio': artisan_profile.bio if artisan_profile else None,
        }

        # Pricing validation: Base price is confirmed selling price
        confirmed_selling_price = float(product.base_price) if product.base_price is not None else 0.0

        product_full_dict = product.to_dict()
        product_full_dict['catalog'] = active_catalog.to_dict() if active_catalog else None
        product_full_dict['artisan'] = safe_artisan
        product_full_dict['pricing'] = {
            'confirmed_price': confirmed_selling_price,
            'currency': product.currency or 'INR',
            'is_confirmed': confirmed_selling_price > 0,
        }
        product_full_dict['price'] = confirmed_selling_price

        return {
            'status': 'success',
            'data': product_full_dict,
            'product': product.to_dict(),
            'catalog': active_catalog.to_dict() if active_catalog else None,
            'artisan': safe_artisan,
            'pricing': {
                'confirmed_price': confirmed_selling_price,
                'currency': product.currency or 'INR',
                'is_confirmed': confirmed_selling_price > 0,
            }
        }, 200

    @classmethod
    def get_artisan_storefront(cls, artisan_id: str) -> tuple[dict, int]:
        """
        Public artisan storefront view.
        Strict privacy: Exposes ONLY display name, craft type, state/district,
        public story, and their published products.
        """
        if not is_valid_uuid(artisan_id):
            return {'status': 'error', 'message': 'Invalid artisan ID format.'}, 400

        user = db.session.get(User, artisan_id)
        if not user or user.role != 'artisan':
            return {'status': 'error', 'message': 'Artisan storefront not found.'}, 404

        profile = user.artisan_profile

        # Only published products
        published_products = Product.query.filter(
            Product.artisan_id == user.id,
            Product.status.in_(cls.PUBLIC_STATUSES)
        ).order_by(Product.created_at.desc()).all()

        safe_storefront = {
            'id': str(user.id),
            'full_name': user.full_name,
            'craft_category': profile.craft_category if profile else None,
            'craft_type': profile.craft_type if profile else None,
            'state': profile.state if profile else None,
            'district': profile.district if profile else None,
            'village_or_town': profile.village_or_town if profile else None,
            'community_or_region': profile.community_or_region if profile else None,
            'years_of_experience': profile.years_of_experience if profile else 0,
            'bio': profile.bio if profile else None,
            'total_published_crafts': len(published_products),
        }

        prods_dict = [p.to_dict() for p in published_products]
        return {
            'status': 'success',
            'data': {
                'artisan': safe_storefront,
                'products': prods_dict,
            },
            'artisan': safe_storefront,
            'products': prods_dict
        }, 200

    @classmethod
    def create_buyer_enquiry(cls, product_id: str, data: dict, buyer_user_id: str = None) -> tuple[dict, int]:
        """
        Submits direct buyer enquiry or custom order request to the artisan.
        Supports both logged-in buyers and public visitors with valid contact details.
        """
        if not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        if buyer_user_id and not is_valid_uuid(buyer_user_id):
            return {'status': 'error', 'message': 'Invalid buyer user ID format.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        message = (data.get('message') or '').strip()
        if not message:
            return {'status': 'error', 'message': 'Please enter your message or question.'}, 400

        # If buyer is logged in, use their account details
        buyer_name = (data.get('buyer_name') or '').strip()
        buyer_email = (data.get('buyer_email') or '').strip()
        buyer_phone = (data.get('buyer_phone') or '').strip()

        if buyer_user_id:
            buyer_user = db.session.get(User, buyer_user_id)
            if buyer_user:
                buyer_name = buyer_name or buyer_user.full_name
                buyer_email = buyer_email or buyer_user.email
                buyer_phone = buyer_phone or buyer_user.phone_number

        if not buyer_name:
            return {'status': 'error', 'message': 'Please provide your name.'}, 400
        if not buyer_email and not buyer_phone:
            return {'status': 'error', 'message': 'Please provide an email or phone number so the artisan can reach you.'}, 400

        now = datetime.now(timezone.utc)
        enquiry = BuyerEnquiry(
            artisan_id=product.artisan_id,
            product_id=product.id,
            buyer_id=buyer_user_id if buyer_user_id else None,
            buyer_name=buyer_name,
            buyer_email=buyer_email,
            buyer_phone=buyer_phone,
            message=message,
            status='pending',
            created_at=now,
            updated_at=now
        )
        db.session.add(enquiry)
        db.session.flush()

        # If buyer has an account, save as initial thread message
        if buyer_user_id:
            init_msg = EnquiryMessage(
                enquiry_id=enquiry.id,
                sender_id=buyer_user_id,
                sender_role='buyer',
                recipient_id=product.artisan_id,
                message=message,
                is_read=False,
                created_at=now
            )
            db.session.add(init_msg)

        # Initial status history
        history = EnquiryStatusHistory(
            enquiry_id=enquiry.id,
            changed_by_user_id=buyer_user_id if buyer_user_id else None,
            old_status=None,
            new_status='pending',
            notes='Initial buyer enquiry submitted from marketplace.',
            created_at=now
        )
        db.session.add(history)

        # In-app notification for the artisan
        notif = Notification(
            user_id=product.artisan_id,
            enquiry_id=enquiry.id,
            type='new_enquiry',
            title='New Buyer Enquiry',
            message=f"New inquiry from {buyer_name} for '{product.title}'.",
            is_read=False,
            created_at=now
        )
        db.session.add(notif)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Your enquiry has been delivered directly to the artisan.',
                'enquiry': enquiry.to_dict()
            }, 201
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': f'Failed to submit enquiry: {str(e)}'}, 500
