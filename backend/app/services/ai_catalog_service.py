"""
AI Vision Product Catalog Generator Service.
Integrates vision-capable AI (Google Gemini or OpenAI) to analyze uploaded product photographs
and artisan voice descriptions to produce professional, multilingual e-commerce catalogs.
"""
import os
import re
import json
import base64
import mimetypes
from datetime import datetime, timezone
import requests
from flask import current_app
from extensions import db
from app.models.user import User
from app.models.product import Product, Category, ProductCatalog
from app.models.artisan_profile import ArtisanProfile
from app.services.storage_service import StorageService
from app.utils.errors import safe_error_message


class AICatalogService:
    """Orchestrates vision AI analysis and smart catalog generation for artisan products."""

    LANGUAGE_NAMES = {
        'te': 'Telugu (తెలుగు)',
        'hi': 'Hindi (हिन्दी)',
        'en': 'English'
    }

    @classmethod
    def get_api_credentials(cls):
        """Checks and returns configured AI API credentials."""
        gemini_key = current_app.config.get('GEMINI_API_KEY') or os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_API_KEY')
        openai_key = current_app.config.get('OPENAI_API_KEY') or os.getenv('OPENAI_API_KEY')

        gemini_model = current_app.config.get('GEMINI_MODEL') or os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')
        openai_model = current_app.config.get('OPENAI_MODEL') or os.getenv('OPENAI_MODEL', 'gpt-4o-mini')

        return {
            'gemini_key': gemini_key.strip() if gemini_key else None,
            'gemini_model': gemini_model,
            'openai_key': openai_key.strip() if openai_key else None,
            'openai_model': openai_model
        }

    @classmethod
    def generate_catalog(cls, artisan_user_id: str, product_id: str, target_lang: str = 'en') -> tuple[dict, int]:
        """
        Generates an AI-powered e-commerce product catalog using:
        1. Actual uploaded product photo.
        2. Artisan's voice-transcribed description.
        3. Multimodal vision analysis.
        4. Target language output (Telugu, Hindi, or English).
        5. Preserves original artisan description.
        """
        # 1. Fetch and verify product ownership
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(artisan_user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        # 2. Verify image availability
        if not product.image_url:
            return {
                'status': 'error',
                'error': 'MissingImage',
                'message': 'Please upload a photograph of your handcrafted product before generating an AI catalog.'
            }, 400

        # Load image bytes from local storage or persistent cloud URL (e.g. Cloudinary)
        image_bytes, mime_type, read_err = StorageService.read_image_bytes(product.image_url)
        if read_err or not image_bytes:
            return {
                'status': 'error',
                'error': 'ImageFileNotFound',
                'message': read_err or f"Product image file '{os.path.basename(product.image_url)}' was not found on the server."
            }, 400

        try:
            base64_image = base64.b64encode(image_bytes).decode('utf-8')
            if not mime_type or mime_type not in ('image/jpeg', 'image/png', 'image/webp'):
                mime_type = 'image/jpeg'
        except Exception as e:
            return {
                'status': 'error',
                'message': safe_error_message('Failed to prepare product image for AI analysis', e)
            }, 500

        # 3. Check AI API configuration
        creds = cls.get_api_credentials()
        if not creds['gemini_key'] and not creds['openai_key']:
            return {
                'status': 'error',
                'error': 'MissingAIConfiguration',
                'message': (
                    'AI Catalog Generator requires an active vision API key. '
                    'Please configure GEMINI_API_KEY (recommended) or OPENAI_API_KEY in backend/.env '
                    'to enable live multimodal catalog generation.'
                ),
                'required_variables': ['GEMINI_API_KEY', 'OPENAI_API_KEY'],
                'instructions': 'Add GEMINI_API_KEY=your_key in backend/.env and re-trigger generation.'
            }, 400

        # 4. Gather artisan profile context
        user = db.session.get(User, artisan_user_id)
        profile = user.artisan_profile if user else None
        artisan_name = user.full_name if user else 'Master Artisan'
        artisan_location_parts = []
        if profile:
            if profile.village_or_town:
                artisan_location_parts.append(profile.village_or_town)
            if profile.district:
                artisan_location_parts.append(profile.district)
            if profile.state:
                artisan_location_parts.append(profile.state)
        artisan_location = ', '.join(artisan_location_parts) if artisan_location_parts else 'India'

        lang_code = target_lang.lower().strip() if target_lang else 'en'
        if lang_code not in ('te', 'hi', 'en'):
            lang_code = 'en'
        lang_name = cls.LANGUAGE_NAMES.get(lang_code, 'English')

        # 5. Build prompt
        prompt = cls._build_catalog_prompt(
            product=product,
            artisan_name=artisan_name,
            artisan_location=artisan_location,
            lang_code=lang_code,
            lang_name=lang_name
        )

        # 6. Call Vision AI Provider
        ai_data = None
        call_error = None

        if creds['gemini_key']:
            ai_data, call_error = cls._call_gemini_vision(
                api_key=creds['gemini_key'],
                model=creds['gemini_model'],
                prompt=prompt,
                base64_image=base64_image,
                mime_type=mime_type
            )
        elif creds['openai_key']:
            ai_data, call_error = cls._call_openai_vision(
                api_key=creds['openai_key'],
                model=creds['openai_model'],
                prompt=prompt,
                base64_image=base64_image,
                mime_type=mime_type
            )

        if call_error:
            return {
                'status': 'error',
                'error': 'AIGenerationFailed',
                'message': call_error
            }, 502

        if not ai_data:
            return {
                'status': 'error',
                'error': 'AIGenerationFailed',
                'message': 'AI provider did not return valid catalog data. Please try again.'
            }, 502

        unwrapped_ai = cls._unwrap_ai_data(ai_data)
        if not unwrapped_ai or not any(bool(v) for v in unwrapped_ai.values() if v is not None and v != ''):
            return {
                'status': 'error',
                'error': 'AIGenerationFailed',
                'message': 'AI provider did not return valid catalog data. Please try again.'
            }, 502

        # 7. Normalize fields and validate
        normalized = cls._normalize_catalog_fields(unwrapped_ai, fallback_product=product)

        # Validate that title is non-empty before saving
        if not normalized.get('title') or not str(normalized['title']).strip():
            return {
                'status': 'error',
                'error': 'ValidationError',
                'message': 'AI generated catalog must have a valid title. Please provide a product title.',
                'missing_fields': ['title']
            }, 400

        # 8. Sanitize and store catalog in PostgreSQL
        try:
            # Check if a catalog in this language already exists for this product
            catalog = ProductCatalog.query.filter_by(
                product_id=product.id,
                language=lang_code
            ).first()

            if not catalog:
                catalog = ProductCatalog(
                    product_id=product.id,
                    artisan_id=product.artisan_id,
                    language=lang_code,
                    status='draft'
                )
                db.session.add(catalog)

            catalog.title = normalized['title']
            catalog.description = normalized['description']
            catalog.story = normalized['story']
            catalog.craft_category = normalized['craft_category']
            catalog.materials = normalized['materials']
            catalog.dimensions = normalized['dimensions']
            catalog.suggested_price = normalized['suggested_price']
            catalog.highlights = normalized['highlights']
            catalog.tags = normalized['tags']
            catalog.market_price_insights = normalized['market_price_insights']
            catalog.raw_ai_response = unwrapped_ai
            catalog.status = 'draft'
            catalog.updated_at = datetime.now(timezone.utc)

            # Also update product fields
            product.title = catalog.title
            if catalog.suggested_price:
                product.suggested_market_price = catalog.suggested_price
            if catalog.highlights:
                product.highlights = catalog.highlights
            if catalog.tags:
                product.tags = catalog.tags
            if catalog.market_price_insights:
                product.market_price_insights = catalog.market_price_insights
            product.updated_at = datetime.now(timezone.utc)

            db.session.commit()

            catalog_dict = catalog.to_dict()
            catalog_dict['artisan_name'] = artisan_name
            catalog_dict['artisan_location'] = artisan_location
            catalog_dict['image_url'] = product.image_url
            catalog_dict['original_voice_description'] = product.voice_description
            catalog_dict['original_voice_language'] = product.description_language

            return {
                'status': 'success',
                'message': f'AI Catalog successfully generated in {lang_name}!',
                'catalog': catalog_dict,
                'product': product.to_dict()
            }, 200

        except Exception as e:
            db.session.rollback()
            return {
                'status': 'error',
                'message': safe_error_message('Failed to store generated catalog in database', e)
            }, 500

    @classmethod
    def get_catalog(cls, artisan_user_id: str, product_id: str, lang: str = None) -> tuple[dict, int]:
        """Retrieves saved product catalog from PostgreSQL."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(artisan_user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        query = ProductCatalog.query.filter_by(product_id=product.id)
        if lang:
            catalog = query.filter_by(language=lang.lower().strip()).first()
        else:
            catalog = query.order_by(ProductCatalog.updated_at.desc()).first()

        user = db.session.get(User, artisan_user_id)
        profile = user.artisan_profile if user else None
        artisan_name = user.full_name if user else 'Master Artisan'
        artisan_location_parts = []
        if profile:
            if profile.village_or_town:
                artisan_location_parts.append(profile.village_or_town)
            if profile.district:
                artisan_location_parts.append(profile.district)
            if profile.state:
                artisan_location_parts.append(profile.state)
        artisan_location = ', '.join(artisan_location_parts) if artisan_location_parts else 'India'

        if not catalog:
            # Construct default baseline catalog from product fields
            return {
                'status': 'success',
                'has_catalog': False,
                'catalog': {
                    'product_id': str(product.id),
                    'artisan_id': str(product.artisan_id),
                    'artisan_name': artisan_name,
                    'artisan_location': artisan_location,
                    'title': product.title,
                    'description': product.description,
                    'story': product.story,
                    'craft_category': product.category.name if product.category else 'Handicraft',
                    'materials': product.materials or [],
                    'dimensions': product.dimensions,
                    'suggested_price': float(product.suggested_market_price) if product.suggested_market_price else (float(product.base_price) if product.base_price else None),
                    'highlights': product.highlights or [],
                    'tags': product.tags or [],
                    'market_price_insights': product.market_price_insights,
                    'image_url': product.image_url,
                    'original_voice_description': product.voice_description,
                    'original_voice_language': product.description_language,
                    'language': lang or product.description_language or 'en',
                    'status': product.status or 'draft'
                },
                'product': product.to_dict()
            }, 200

        cat_dict = catalog.to_dict()
        cat_dict['artisan_name'] = artisan_name
        cat_dict['artisan_location'] = artisan_location
        cat_dict['image_url'] = product.image_url
        cat_dict['original_voice_description'] = product.voice_description
        cat_dict['original_voice_language'] = product.description_language

        return {
            'status': 'success',
            'has_catalog': True,
            'catalog': cat_dict,
            'product': product.to_dict()
        }, 200

    @classmethod
    def _unwrap_ai_data(cls, raw_data) -> dict:
        """Unwraps nested JSON containers like {'catalog': {...}} or [{'catalog': {...}}] from AI responses."""
        if isinstance(raw_data, list):
            if raw_data and isinstance(raw_data[0], dict):
                raw_data = raw_data[0]
            else:
                return {}

        if not isinstance(raw_data, dict):
            return {}

        for key in ('catalog', 'product_catalog', 'product', 'data', 'response', 'output', 'result'):
            val = raw_data.get(key)
            if isinstance(val, dict):
                return val

        return raw_data

    @classmethod
    def _normalize_catalog_fields(cls, raw_data: dict, fallback_product: Product = None) -> dict:
        """
        Normalizes varying field names from vision AI output or API requests to the ProductCatalog schema:
        - title / product_name / product_title / name / item_name
        - description / product_description / detailed_description / about_product / desc
        - story / maker_story / artisan_story / craft_story / heritage_story / cultural_story
        - craft_category / craft_type / category / category_name / craft
        - materials / materials_used / material_list / material
        - dimensions / size / measurements / dimension
        - suggested_price / recommended_price / fair_price / price / suggested_market_price
        - highlights / key_features / features / bullet_points
        - tags / keywords / search_tags / search_keywords
        - market_price_insights / price_insights / pricing_insights / market_insights / market_evidence
        Uses fallback_product details only when appropriate and available.
        Never fabricates suggested price or market insights if none exist.
        """
        data = cls._unwrap_ai_data(raw_data) if isinstance(raw_data, dict) else {}

        # 1. Title
        title = None
        has_explicit_title = any(k in data for k in ('title', 'product_name', 'product_title', 'name', 'item_name', 'catalog_title'))
        for k in ('title', 'product_name', 'product_title', 'name', 'item_name', 'catalog_title'):
            if data.get(k) and str(data[k]).strip():
                title = str(data[k]).strip()[:255]
                break
        if not title and not has_explicit_title and fallback_product and getattr(fallback_product, 'title', None):
            if str(fallback_product.title).strip():
                title = str(fallback_product.title).strip()[:255]

        # 2. Description
        description = None
        has_explicit_desc = any(k in data for k in ('description', 'product_description', 'detailed_description', 'about_product', 'desc', 'summary'))
        for k in ('description', 'product_description', 'detailed_description', 'about_product', 'desc', 'summary'):
            if data.get(k) and str(data[k]).strip():
                description = str(data[k]).strip()
                break
        if not description and not has_explicit_desc and fallback_product:
            if getattr(fallback_product, 'description', None) and str(fallback_product.description).strip():
                description = str(fallback_product.description).strip()
            elif getattr(fallback_product, 'voice_description', None) and str(fallback_product.voice_description).strip():
                description = str(fallback_product.voice_description).strip()

        # 3. Story
        story = None
        has_explicit_story = any(k in data for k in ('story', 'maker_story', 'artisan_story', 'craft_story', 'heritage_story', 'cultural_story', 'artisan_narrative'))
        for k in ('story', 'maker_story', 'artisan_story', 'craft_story', 'heritage_story', 'cultural_story', 'artisan_narrative'):
            if data.get(k) and str(data[k]).strip():
                story = str(data[k]).strip()
                break
        if not story and not has_explicit_story and fallback_product and getattr(fallback_product, 'story', None):
            if str(fallback_product.story).strip():
                story = str(fallback_product.story).strip()

        # 4. Craft Category
        craft_category = None
        has_explicit_cat = any(k in data for k in ('craft_category', 'craft_type', 'category', 'category_name', 'craft', 'craft_classification'))
        for k in ('craft_category', 'craft_type', 'category', 'category_name', 'craft', 'craft_classification'):
            if data.get(k) and str(data[k]).strip():
                craft_category = str(data[k]).strip()[:100]
                break
        if not craft_category and not has_explicit_cat and fallback_product:
            if getattr(fallback_product, 'category', None) and getattr(fallback_product.category, 'name', None):
                craft_category = str(fallback_product.category.name).strip()[:100]

        # 5. Materials
        materials = []
        raw_mat = None
        for k in ('materials', 'materials_used', 'material_list', 'material'):
            if k in data and data[k] is not None:
                raw_mat = data[k]
                break
        if raw_mat is not None:
            if isinstance(raw_mat, list):
                materials = [str(m).strip() for m in raw_mat if str(m).strip()]
            elif isinstance(raw_mat, str) and raw_mat.strip():
                materials = [m.strip() for m in raw_mat.split(',') if m.strip()]
        elif fallback_product and getattr(fallback_product, 'materials', None):
            if isinstance(fallback_product.materials, list):
                materials = [str(m).strip() for m in fallback_product.materials if str(m).strip()]
            elif isinstance(fallback_product.materials, str) and fallback_product.materials.strip():
                materials = [m.strip() for m in fallback_product.materials.split(',') if m.strip()]

        # 6. Dimensions
        dimensions = None
        for k in ('dimensions', 'size', 'measurements', 'dimension'):
            if data.get(k) and str(data[k]).strip():
                dimensions = str(data[k]).strip()[:100]
                break
        if not dimensions and fallback_product and getattr(fallback_product, 'dimensions', None):
            if str(fallback_product.dimensions).strip():
                dimensions = str(fallback_product.dimensions).strip()[:100]

        # 7. Suggested Price
        suggested_price = None
        for k in ('suggested_price', 'recommended_price', 'fair_price', 'price', 'suggested_market_price'):
            if k in data and data[k] is not None:
                try:
                    cleaned_val = re.sub(r'[^\d.]', '', str(data[k]))
                    if cleaned_val:
                        val = float(cleaned_val)
                        if val > 0:
                            suggested_price = round(val, 2)
                            break
                except (ValueError, TypeError):
                    pass
        if suggested_price is None and fallback_product:
            if getattr(fallback_product, 'suggested_market_price', None):
                try:
                    suggested_price = round(float(fallback_product.suggested_market_price), 2)
                except (ValueError, TypeError):
                    pass
            elif getattr(fallback_product, 'base_price', None):
                try:
                    suggested_price = round(float(fallback_product.base_price), 2)
                except (ValueError, TypeError):
                    pass

        # 8. Highlights
        highlights = []
        raw_hl = None
        for k in ('highlights', 'key_features', 'features', 'bullet_points', 'product_highlights'):
            if k in data and data[k] is not None:
                raw_hl = data[k]
                break
        if raw_hl is not None:
            if isinstance(raw_hl, list):
                highlights = [str(h).strip() for h in raw_hl if str(h).strip()]
            elif isinstance(raw_hl, str) and raw_hl.strip():
                highlights = [re.sub(r'^[\s•\-\*]+', '', line).strip() for line in raw_hl.split('\n') if line.strip()]
                highlights = [h for h in highlights if h]
        elif fallback_product and getattr(fallback_product, 'highlights', None):
            if isinstance(fallback_product.highlights, list):
                highlights = [str(h).strip() for h in fallback_product.highlights if str(h).strip()]

        # 9. Tags
        tags = []
        raw_tags = None
        for k in ('tags', 'keywords', 'search_tags', 'search_keywords'):
            if k in data and data[k] is not None:
                raw_tags = data[k]
                break
        if raw_tags is not None:
            if isinstance(raw_tags, list):
                tags = [str(t).strip() for t in raw_tags if str(t).strip()]
            elif isinstance(raw_tags, str) and raw_tags.strip():
                tags = [t.strip() for t in raw_tags.split(',') if t.strip()]
        elif fallback_product and getattr(fallback_product, 'tags', None):
            if isinstance(fallback_product.tags, list):
                tags = [str(t).strip() for t in fallback_product.tags if str(t).strip()]

        # 10. Market Price Insights
        market_price_insights = None
        for k in ('market_price_insights', 'price_insights', 'pricing_insights', 'market_insights', 'market_evidence', 'pricing_explanation'):
            if data.get(k) and str(data[k]).strip():
                market_price_insights = str(data[k]).strip()
                break
        if not market_price_insights and fallback_product and getattr(fallback_product, 'market_price_insights', None):
            if str(fallback_product.market_price_insights).strip():
                market_price_insights = str(fallback_product.market_price_insights).strip()

        # 11. Language
        language = None
        for k in ('language', 'lang', 'target_lang'):
            if data.get(k) and str(data[k]).strip():
                language = str(data[k]).strip().lower()
                break
        if not language and fallback_product and getattr(fallback_product, 'description_language', None):
            language = str(fallback_product.description_language).strip().lower()
        if language not in ('te', 'hi', 'en'):
            language = 'en'

        # 12. Status
        status = 'draft'
        raw_status = data.get('status')
        if raw_status in ('listed', 'published'):
            status = 'listed'
        elif raw_status == 'draft':
            status = 'draft'

        return {
            'title': title,
            'description': description,
            'story': story,
            'craft_category': craft_category,
            'materials': materials,
            'dimensions': dimensions,
            'suggested_price': suggested_price,
            'highlights': highlights,
            'tags': tags,
            'market_price_insights': market_price_insights,
            'language': language,
            'status': status
        }

    @classmethod
    def save_catalog(cls, artisan_user_id: str, product_id: str, data: dict) -> tuple[dict, int]:
        """Allows editing and persisting catalog fields (Draft or Publish)."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(artisan_user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        data = data or {}
        lang_code = str(data.get('language') or product.description_language or 'en').lower().strip()
        if lang_code not in ('te', 'hi', 'en'):
            lang_code = 'en'

        # Look up existing catalog for this language
        catalog = ProductCatalog.query.filter_by(
            product_id=product.id,
            language=lang_code
        ).first()

        # If not found for lang_code and incoming data has minimal content (e.g. only status), check any existing catalog for product
        if not catalog and ('title' not in data and 'product_name' not in data):
            catalog = ProductCatalog.query.filter_by(
                product_id=product.id
            ).order_by(ProductCatalog.updated_at.desc()).first()

        # Normalize incoming data with fallback to product
        normalized = cls._normalize_catalog_fields(data, fallback_product=product)

        # If existing catalog exists, retain its existing values for fields not supplied in data
        if catalog:
            has_explicit_title = any(k in data for k in ('title', 'product_name', 'product_title', 'name', 'item_name', 'catalog_title'))
            if not has_explicit_title and catalog.title:
                normalized['title'] = catalog.title
            has_explicit_desc = any(k in data for k in ('description', 'product_description', 'detailed_description', 'about_product', 'desc', 'summary'))
            if not has_explicit_desc and catalog.description:
                normalized['description'] = catalog.description
            has_explicit_story = any(k in data for k in ('story', 'maker_story', 'artisan_story', 'craft_story', 'heritage_story', 'cultural_story', 'artisan_narrative'))
            if not has_explicit_story and catalog.story:
                normalized['story'] = catalog.story
            has_explicit_cat = any(k in data for k in ('craft_category', 'craft_type', 'category', 'category_name', 'craft', 'craft_classification'))
            if not has_explicit_cat and catalog.craft_category:
                normalized['craft_category'] = catalog.craft_category
            if 'materials' not in data and catalog.materials:
                normalized['materials'] = catalog.materials
            if 'dimensions' not in data and catalog.dimensions:
                normalized['dimensions'] = catalog.dimensions
            if 'suggested_price' not in data and catalog.suggested_price is not None:
                normalized['suggested_price'] = float(catalog.suggested_price)
            if 'highlights' not in data and catalog.highlights:
                normalized['highlights'] = catalog.highlights
            if 'tags' not in data and catalog.tags:
                normalized['tags'] = catalog.tags
            if not data.get('market_price_insights') and catalog.market_price_insights:
                normalized['market_price_insights'] = catalog.market_price_insights
            if 'status' not in data:
                normalized['status'] = catalog.status

        # Determine target status
        target_status = data.get('status') or (catalog.status if catalog else 'draft')
        if target_status in ('published', 'listed'):
            target_status = 'listed'
        elif target_status != 'listed':
            target_status = 'draft'

        # -------------------------------------------------------------
        # Backend Validation Before Database Insertion
        # -------------------------------------------------------------
        # 1. Title must be a non-empty string for all catalogs
        if not normalized.get('title') or not str(normalized['title']).strip():
            return {
                'status': 'error',
                'error': 'ValidationError',
                'message': 'Catalog title is required and cannot be empty.',
                'missing_fields': ['title']
            }, 400

        # 2. Never insert or update a catalog with status="listed" if required catalog content is missing
        if target_status == 'listed':
            missing_fields = []
            if not normalized.get('title') or not str(normalized['title']).strip():
                missing_fields.append('title')
            if not normalized.get('description') or not str(normalized['description']).strip():
                missing_fields.append('description')
            if not normalized.get('craft_category') or not str(normalized['craft_category']).strip():
                missing_fields.append('craft_category')

            if missing_fields:
                return {
                    'status': 'error',
                    'error': 'ValidationError',
                    'message': f"Cannot list or publish an incomplete catalog. Missing required fields: {', '.join(missing_fields)}.",
                    'missing_fields': missing_fields
                }, 400

        # Instantiate catalog if none existed
        if not catalog:
            catalog = ProductCatalog(
                product_id=product.id,
                artisan_id=product.artisan_id,
                language=lang_code
            )
            db.session.add(catalog)

        # Apply validated fields
        catalog.title = normalized['title']
        catalog.description = normalized['description']
        catalog.story = normalized['story']
        catalog.craft_category = normalized['craft_category']
        catalog.materials = normalized['materials']
        catalog.dimensions = normalized['dimensions']
        catalog.suggested_price = normalized['suggested_price']
        catalog.highlights = normalized['highlights']
        catalog.tags = normalized['tags']
        catalog.market_price_insights = normalized['market_price_insights']
        catalog.language = normalized['language'] or lang_code
        catalog.status = target_status
        catalog.updated_at = datetime.now(timezone.utc)

        # Sync with product
        product.title = catalog.title
        if catalog.description:
            product.description = catalog.description
        if catalog.story:
            product.story = catalog.story
        if catalog.materials:
            product.materials = catalog.materials
        if catalog.dimensions:
            product.dimensions = catalog.dimensions
        if catalog.suggested_price:
            product.suggested_market_price = catalog.suggested_price
        if catalog.highlights:
            product.highlights = catalog.highlights
        if catalog.tags:
            product.tags = catalog.tags
        if catalog.market_price_insights:
            product.market_price_insights = catalog.market_price_insights

        if target_status == 'listed':
            product.status = 'listed'
        elif target_status == 'draft' and product.status != 'listed':
            product.status = 'draft'

        product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Product catalog saved successfully.',
                'catalog': catalog.to_dict(),
                'product': product.to_dict()
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': safe_error_message('Failed to save catalog', e)}, 500

    @classmethod
    def publish_catalog(cls, artisan_user_id: str, product_id: str, data: dict = None) -> tuple[dict, int]:
        """Publishes product and its catalogs to live status."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(artisan_user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        data = dict(data) if data else {}
        data['status'] = 'listed'

        lang_code = str(data.get('language') or product.description_language or 'en').lower().strip()
        if lang_code not in ('te', 'hi', 'en'):
            lang_code = 'en'

        # Find existing catalog
        catalog = ProductCatalog.query.filter_by(
            product_id=product.id,
            language=lang_code
        ).first()

        if not catalog and ('title' not in data and 'product_name' not in data):
            catalog = ProductCatalog.query.filter_by(
                product_id=product.id
            ).order_by(ProductCatalog.updated_at.desc()).first()

        # If no catalog exists in database and incoming data has no content, check if product has complete info
        if not catalog and not data.get('title') and not data.get('product_name'):
            missing = []
            if not product.title or not str(product.title).strip():
                missing.append('title')
            if not product.description or not str(product.description).strip():
                missing.append('description')
            cat_name = product.category.name if product.category else None
            if not cat_name or not str(cat_name).strip():
                missing.append('craft_category')

            if missing:
                return {
                    'status': 'error',
                    'error': 'ValidationError',
                    'message': f"Cannot publish product without a complete catalog. Missing required fields: {', '.join(missing)}. Please generate or edit the catalog before publishing.",
                    'missing_fields': missing
                }, 400

        return cls.save_catalog(artisan_user_id, product_id, data)

    # -------------------------------------------------------------
    # Internal Helpers
    # -------------------------------------------------------------
    @classmethod
    def _build_catalog_prompt(cls, product: Product, artisan_name: str, artisan_location: str, lang_code: str, lang_name: str) -> str:
        """Constructs high-precision multimodal prompt enforcing non-hallucination and cultural authenticity."""
        voice_desc = product.voice_description or 'None provided.'
        draft_title = product.title or 'Handmade Craft Creation'
        draft_materials = ', '.join(product.materials) if product.materials else 'Authentic traditional materials'
        draft_dimensions = product.dimensions or 'Standard handcrafted size'
        base_price = f"₹{product.base_price:.2f}" if product.base_price else "Not specified"
        existing_cat = product.category.name if product.category else 'Traditional Handicraft'

        return f"""You are an expert specialist in Indian Traditional Handicrafts, Handloom Textiles, and Ethical Fair-Trade Market Linkage.
Your task is to analyze the attached photograph of an authentic handmade piece created by an artisan, together with their voice-recorded description, and generate a professional, attractive e-commerce catalog.

LANGUAGE REQUIREMENT:
All text MUST be generated in {lang_name} ({lang_code}).

ARTISAN AND PRODUCT CONTEXT:
- Maker / Artisan Name: {artisan_name}
- Maker Geographical Origin: {artisan_location}
- Original Voice Description (Verbatim from Artisan): "{voice_desc}"
- Original Description Language: {product.description_language or 'en'}
- Preliminary Artisan Notes / Title: "{draft_title}"
- Stated Craft Category: "{existing_cat}"
- Stated Materials: "{draft_materials}"
- Stated Dimensions: "{draft_dimensions}"
- Artisan Base Production Cost / Starting Price: {base_price}

CRITICAL RULES:
1. Grounding: Rely strictly on visual evidence in the photograph and details confirmed in the artisan's voice description. Do NOT invent false certifications, laboratory tests, or non-existent materials.
2. Title: Create an attractive, culturally dignified title in {lang_name} (5-10 words).
3. Description: Write an elegant, rich product description (2-3 paragraphs in {lang_name}) highlighting the craftsmanship, traditional hand techniques, visual aesthetics, and usability.
4. Highlights: Provide 3 to 5 clear, compelling bullet points in {lang_name} noting distinctive visual features, texture, motifs, and finish.
5. Craft Category & Materials: Identify or confirm the traditional craft classification and materials strictly based on what is visible or stated.
6. Maker Story: Craft an authentic cultural narrative (1-2 paragraphs in {lang_name}) honoring the maker's heritage, regional roots ({artisan_location}), and dedication to keeping this tradition alive.
7. Suggested Price & Market Evidence:
   - Provide a numeric fair selling price (in Indian Rupees INR ₹).
   - If base cost is provided ({base_price}), recommend a fair market value incorporating raw material costs, handcrafting labor hours, and ethical consumer benchmarks (typically 20% to 35% margin above base production cost to ensure fair artisan livelihood without middleman exploitation).
   - Provide 'market_price_insights' in {lang_name} citing the market evidence (e.g. comparing handcrafting hours, raw material quality, and urban craft exhibition price benchmarks).
8. Tags: Provide 5 to 8 relevant search keywords in {lang_name}.

OUTPUT FORMAT:
You MUST respond ONLY with a valid JSON object with the exact keys:
{{
  "title": "string",
  "description": "string",
  "story": "string",
  "craft_category": "string",
  "materials": ["string", "string"],
  "dimensions": "string",
  "suggested_price": 2500,
  "highlights": ["string", "string", "string"],
  "tags": ["string", "string", "string"],
  "market_price_insights": "string"
}}
"""

    @classmethod
    def _call_gemini_vision(cls, api_key: str, model: str, prompt: str, base64_image: str, mime_type: str) -> tuple[dict | None, str | None]:
        """Calls Google Gemini Vision API."""
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        headers = {'Content-Type': 'application/json'}

        payload = {
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {
                            "inline_data": {
                                "mime_type": mime_type,
                                "data": base64_image
                            }
                        }
                    ]
                }
            ],
            "generationConfig": {
                "temperature": 0.2,
                "responseMimeType": "application/json"
            }
        }

        timeout_sec = int(current_app.config.get('GEMINI_TIMEOUT_SECONDS', 45))
        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=timeout_sec)
            if resp.status_code == 429:
                return None, "AI service rate limit reached. Please wait a moment and try again."
            if resp.status_code in (401, 403):
                return None, "AI service authentication failed. Please verify the configured Gemini API key."
            if resp.status_code != 200:
                err_detail = "Unexpected response from Gemini API."
                try:
                    err_json = resp.json()
                    msg = err_json.get('error', {}).get('message')
                    if msg:
                        err_detail = msg
                except Exception:
                    pass
                return None, f"Gemini API returned HTTP {resp.status_code}: {err_detail}"

            data = resp.json()
            candidates = data.get('candidates', [])
            if not candidates:
                return None, "Gemini API returned no response candidates."

            raw_text = candidates[0].get('content', {}).get('parts', [{}])[0].get('text', '')
            parsed = cls._parse_json_from_text(raw_text)
            if not parsed:
                return None, "Failed to parse structured JSON from Gemini response."

            return parsed, None

        except requests.exceptions.Timeout:
            return None, f"Gemini API request timed out after {timeout_sec} seconds. Please try again."
        except requests.exceptions.RequestException:
            return None, "Network error connecting to Gemini API. Please try again shortly."
        except Exception as e:
            return None, safe_error_message("Unexpected error during Gemini vision processing", e)

    @classmethod
    def _call_openai_vision(cls, api_key: str, model: str, prompt: str, base64_image: str, mime_type: str) -> tuple[dict | None, str | None]:
        """Calls OpenAI Vision API as secondary fallback provider."""
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }

        image_data_url = f"data:{mime_type};base64,{base64_image}"
        payload = {
            "model": model,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": image_data_url,
                                "detail": "high"
                            }
                        }
                    ]
                }
            ],
            "temperature": 0.2
        }

        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=45)
            if resp.status_code == 429:
                return None, "AI service rate limit reached. Please wait a moment and try again."
            if resp.status_code in (401, 403):
                return None, "AI service authentication failed. Please verify the configured OpenAI API key."
            if resp.status_code != 200:
                err_detail = "Unexpected response from OpenAI API."
                try:
                    err_json = resp.json()
                    msg = err_json.get('error', {}).get('message')
                    if msg:
                        err_detail = msg
                except Exception:
                    pass
                return None, f"OpenAI API returned HTTP {resp.status_code}: {err_detail}"

            data = resp.json()
            choices = data.get('choices', [])
            if not choices:
                return None, "OpenAI API returned no response choices."

            raw_text = choices[0].get('message', {}).get('content', '')
            parsed = cls._parse_json_from_text(raw_text)
            if not parsed:
                return None, "Failed to parse structured JSON from OpenAI response."

            return parsed, None

        except requests.exceptions.Timeout:
            return None, "OpenAI API request timed out after 45 seconds."
        except requests.exceptions.RequestException:
            return None, "Network error connecting to OpenAI API. Please try again shortly."
        except Exception as e:
            return None, safe_error_message("Unexpected error during OpenAI vision processing", e)

    @staticmethod
    def _parse_json_from_text(text: str) -> dict | None:
        """Robust parser handling clean JSON or JSON inside markdown code fences."""
        if not text:
            return None

        # Clean markdown code fences if present
        clean_text = text.strip()
        if clean_text.startswith('```json'):
            clean_text = clean_text[7:]
        elif clean_text.startswith('```'):
            clean_text = clean_text[3:]
        if clean_text.endswith('```'):
            clean_text = clean_text[:-3]
        clean_text = clean_text.strip()

        try:
            return json.loads(clean_text)
        except json.JSONDecodeError:
            # Fallback regex search for json block
            match = re.search(r'\{.*\}', text, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group(0))
                except json.JSONDecodeError:
                    pass
        return None
