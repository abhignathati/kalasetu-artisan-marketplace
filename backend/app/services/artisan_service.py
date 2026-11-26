"""
Artisan profile & dashboard service implementing real PostgreSQL statistics,
product management, profile completion calculation, and enquiry tracking.
"""
import os
import uuid
from datetime import datetime, timezone
from PIL import Image
from flask import current_app
from werkzeug.utils import secure_filename
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category
from app.models.enquiry import BuyerEnquiry
from app.services.storage_service import StorageService
from app.utils.errors import safe_error_message
from app.utils.validators import is_valid_uuid
from extensions import db


class ArtisanService:
    """Operations on artisan onboarding, dashboard analytics, and catalog products."""

    VALID_CRAFT_CATEGORIES = [
        'Handloom & Textiles',
        'Pottery & Ceramics',
        'Woodcraft & Carving',
        'Metal Craft',
        'Jewelry & Beadwork',
        'Leather & Footwear',
        'Painting & Folk Art',
        'Stone & Marble Work',
        'Other Traditional Craft'
    ]

    PROFILE_FIELDS = [
        ('full_name', 'Full Name', lambda u, p: bool(u.full_name and u.full_name.strip())),
        ('phone_number', 'Phone Number', lambda u, p: bool(u.phone_number and u.phone_number.strip())),
        ('preferred_language', 'Preferred Language', lambda u, p: bool(u.preferred_language)),
        ('state', 'State', lambda u, p: bool(p.state and p.state.strip())),
        ('district', 'District', lambda u, p: bool(p.district and p.district.strip())),
        ('village_or_town', 'Village / Town', lambda u, p: bool(p.village_or_town and p.village_or_town.strip())),
        ('craft_category', 'Craft Category', lambda u, p: bool(p.craft_category and p.craft_category.strip())),
        ('years_of_experience', 'Craft Experience', lambda u, p: (p.years_of_experience is not None and p.years_of_experience > 0)),
        ('bio', 'Artisan Story (Bio)', lambda u, p: bool(p.bio and len(p.bio.strip()) >= 10)),
    ]

    @classmethod
    def calculate_profile_completion(cls, user: User, profile: ArtisanProfile) -> dict:
        """
        Calculates profile completion percentage using actual PostgreSQL fields.
        """
        completed_fields = []
        missing_fields = []

        for field_key, label, validator in cls.PROFILE_FIELDS:
            if validator(user, profile):
                completed_fields.append({'key': field_key, 'label': label})
            else:
                missing_fields.append({'key': field_key, 'label': label})

        total = len(cls.PROFILE_FIELDS)
        completed_count = len(completed_fields)
        percentage = round((completed_count / total) * 100) if total > 0 else 0

        # Must have at least name, state, district, village, and craft category
        is_complete = bool(
            user.full_name and
            profile.state and
            profile.district and
            profile.village_or_town and
            profile.craft_category
        )

        return {
            'percentage': percentage,
            'is_complete': is_complete,
            'completed_count': completed_count,
            'total_count': total,
            'completed_fields': completed_fields,
            'missing_fields': missing_fields,
        }

    @staticmethod
    def get_dashboard_summary(user_id: str) -> tuple[dict, int]:
        """
        Retrieves real-time dashboard statistics, profile completion,
        and latest 5 products for the authenticated artisan.
        """
        user = db.session.get(User, user_id)
        if not user or user.role != 'artisan':
            return {'status': 'error', 'message': 'Artisan not found.'}, 404

        profile = user.artisan_profile
        if not profile:
            profile = ArtisanProfile(user_id=user.id)
            db.session.add(profile)
            db.session.commit()

        # 1. Product Statistics from actual database
        total_products = Product.query.filter_by(artisan_id=user.id).count()
        published_products = Product.query.filter(
            Product.artisan_id == user.id,
            Product.status.in_(['listed', 'published', 'cataloged'])
        ).count()
        draft_products = Product.query.filter_by(artisan_id=user.id, status='draft').count()

        # 2. Buyer Enquiries Count from actual database
        total_enquiries = BuyerEnquiry.query.filter_by(artisan_id=user.id).count()

        # 3. Latest 5 products
        recent_prods = Product.query.filter_by(artisan_id=user.id)\
            .order_by(Product.created_at.desc())\
            .limit(5)\
            .all()

        # 4. Profile completion calculation
        completion = ArtisanService.calculate_profile_completion(user, profile)

        return {
            'status': 'success',
            'artisan': {
                'id': str(user.id),
                'full_name': user.full_name,
                'email': user.email,
                'phone_number': user.phone_number,
                'preferred_language': user.preferred_language or 'en',
            },
            'profile': profile.to_dict(),
            'stats': {
                'total_products': total_products,
                'published_products': published_products,
                'draft_products': draft_products,
                'total_enquiries': total_enquiries,
            },
            'recent_products': [p.to_dict() for p in recent_prods],
            'profile_completion': completion,
        }, 200

    @staticmethod
    def get_profile(user_id: str) -> tuple[dict, int]:
        """Retrieve artisan profile for the given user ID."""
        user = db.session.get(User, user_id)
        if not user:
            return {'status': 'error', 'message': 'Artisan user not found.'}, 404

        if user.role != 'artisan':
            return {'status': 'error', 'message': 'User is not registered as an artisan.'}, 403

        profile = user.artisan_profile
        if not profile:
            profile = ArtisanProfile(user_id=user.id)
            db.session.add(profile)
            db.session.commit()

        completion = ArtisanService.calculate_profile_completion(user, profile)

        return {
            'status': 'success',
            'user': user.to_dict(include_profile=False),
            'profile': profile.to_dict(),
            'completion': completion,
        }, 200

    @staticmethod
    def save_profile(user_id: str, data: dict) -> tuple[dict, int]:
        """Creates or updates an artisan profile."""
        if not data or not isinstance(data, dict):
            return {'status': 'error', 'message': 'Invalid profile payload.'}, 400

        user = db.session.get(User, user_id)
        if not user:
            return {'status': 'error', 'message': 'User not found.'}, 404

        if user.role != 'artisan':
            return {'status': 'error', 'message': 'Only artisan accounts can have an artisan profile.'}, 403

        if 'role' in data and data['role'] != user.role:
            return {
                'status': 'error',
                'error': 'Forbidden',
                'message': 'Modifying account role through profile updates is prohibited.'
            }, 403

        profile = user.artisan_profile
        if not profile:
            profile = ArtisanProfile(user_id=user.id)
            db.session.add(profile)

        if 'full_name' in data and data['full_name']:
            user.full_name = str(data['full_name']).strip()[:150]
        if 'phone_number' in data:
            user.phone_number = str(data['phone_number']).strip()[:20] if data['phone_number'] else None
        if 'preferred_language' in data and data['preferred_language'] in ('en', 'hi', 'te'):
            user.preferred_language = data['preferred_language']

        if 'craft_category' in data:
            profile.craft_category = str(data['craft_category']).strip()[:100]
        if 'craft_type' in data:
            profile.craft_type = str(data['craft_type']).strip()[:100]

        if 'state' in data:
            profile.state = str(data['state']).strip()[:100]
        if 'district' in data:
            profile.district = str(data['district']).strip()[:100]
        if 'village_or_town' in data:
            profile.village_or_town = str(data['village_or_town']).strip()[:150]
        if 'community_or_region' in data:
            profile.community_or_region = str(data['community_or_region']).strip()[:150]

        if 'years_of_experience' in data:
            try:
                exp = int(data['years_of_experience'])
                profile.years_of_experience = max(0, min(exp, 80))
            except (ValueError, TypeError):
                profile.years_of_experience = 0

        if 'bio' in data:
            profile.bio = str(data['bio']).strip()

        completion = ArtisanService.calculate_profile_completion(user, profile)
        profile.onboarding_completed = completion['is_complete']
        profile.updated_at = datetime.now(timezone.utc)
        user.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Artisan profile saved successfully.',
                'user': user.to_dict(include_profile=False),
                'profile': profile.to_dict(),
                'completion': completion,
                'onboarding_completed': profile.onboarding_completed,
            }, 200
        except Exception:
            db.session.rollback()
            return {'status': 'error', 'message': 'Failed to save artisan profile.'}, 500

    # -------------------------------------------------------------
    # Product Management APIs (Artisan Owned)
    # -------------------------------------------------------------
    @staticmethod
    def get_products(user_id: str, status_filter=None, category_id=None, search=None) -> tuple[dict, int]:
        """Fetch all products belonging to authenticated artisan."""
        query = Product.query.filter_by(artisan_id=user_id)

        if status_filter and status_filter != 'all':
            query = query.filter_by(status=status_filter)

        if category_id:
            try:
                query = query.filter_by(category_id=int(category_id))
            except (ValueError, TypeError):
                pass

        if search:
            search_pattern = f"%{search.strip()}%"
            query = query.filter(
                db.or_(
                    Product.title.ilike(search_pattern),
                    Product.description.ilike(search_pattern)
                )
            )

        products = query.order_by(Product.created_at.desc()).all()
        return {
            'status': 'success',
            'count': len(products),
            'products': [p.to_dict() for p in products]
        }, 200

    @staticmethod
    def get_product_by_id(user_id: str, product_id: str) -> tuple[dict, int]:
        """Fetch single product ensuring ownership verification."""
        if not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        return {'status': 'success', 'product': product.to_dict()}, 200

    @staticmethod
    def create_product(user_id: str, data: dict) -> tuple[dict, int]:
        """Create a new product for the authenticated artisan."""
        if not data or not isinstance(data, dict):
            return {'status': 'error', 'message': 'Invalid product payload.'}, 400

        title = str(data.get('title', '')).strip()
        if not title:
            return {'status': 'error', 'message': 'Product title is required.'}, 400

        # Validate category if provided
        cat_id = data.get('category_id')
        if cat_id:
            try:
                cat = db.session.get(Category, int(cat_id))
                if not cat:
                    cat_id = None
            except (ValueError, TypeError):
                cat_id = None

        # Price validation
        base_price = None
        if 'base_price' in data and data['base_price'] is not None:
            try:
                base_price = round(float(data['base_price']), 2)
                if base_price < 0:
                    return {'status': 'error', 'message': 'Base price cannot be negative.'}, 400
            except (ValueError, TypeError):
                return {'status': 'error', 'message': 'Base price must be a valid number.'}, 400

        suggested_price = None
        if 'suggested_market_price' in data and data['suggested_market_price'] is not None:
            try:
                suggested_price = round(float(data['suggested_market_price']), 2)
            except (ValueError, TypeError):
                pass

        stock = 1
        if 'stock_quantity' in data:
            try:
                stock = max(0, int(data['stock_quantity']))
            except (ValueError, TypeError):
                stock = 1

        status = data.get('status', 'draft')
        if status not in ('draft', 'cataloged', 'listed', 'archived'):
            status = 'draft'

        desc_lang = str(data.get('description_language', 'en')).strip().lower()
        if desc_lang not in ('te', 'hi', 'en'):
            desc_lang = 'en'

        voice_desc = data.get('voice_description')
        if voice_desc:
            voice_desc = str(voice_desc).strip()

        # If description is empty but voice_description was provided, default description to it
        description = data.get('description')
        if not description and voice_desc:
            description = voice_desc

        product = Product(
            artisan_id=user_id,
            category_id=cat_id,
            title=title[:255],
            story=data.get('story'),
            description=description,
            dimensions=data.get('dimensions'),
            materials=data.get('materials') if isinstance(data.get('materials'), list) else [],
            base_price=base_price,
            suggested_market_price=suggested_price,
            stock_quantity=stock,
            status=status,
            image_url=data.get('image_url'),
            voice_description=voice_desc,
            description_language=desc_lang
        )

        try:
            db.session.add(product)
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Product created successfully.',
                'product': product.to_dict()
            }, 201
        except Exception:
            db.session.rollback()
            return {'status': 'error', 'message': 'Failed to create product in database.'}, 500

    @staticmethod
    def update_product(user_id: str, product_id: str, data: dict) -> tuple[dict, int]:
        """Update an existing product with ownership verification."""
        if not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        if 'title' in data and data['title']:
            product.title = str(data['title']).strip()[:255]

        if 'category_id' in data:
            try:
                cat_id = int(data['category_id']) if data['category_id'] else None
                if cat_id:
                    cat = db.session.get(Category, cat_id)
                    if cat:
                        product.category_id = cat_id
                else:
                    product.category_id = None
            except (ValueError, TypeError):
                pass

        if 'base_price' in data and data['base_price'] is not None:
            try:
                price = round(float(data['base_price']), 2)
                if price >= 0:
                    product.base_price = price
            except (ValueError, TypeError):
                pass

        if 'stock_quantity' in data:
            try:
                product.stock_quantity = max(0, int(data['stock_quantity']))
            except (ValueError, TypeError):
                pass

        if 'status' in data and data['status'] in ('draft', 'cataloged', 'listed', 'archived'):
            product.status = data['status']

        if 'story' in data:
            product.story = data['story']
        if 'description' in data:
            product.description = data['description']
        if 'dimensions' in data:
            product.dimensions = data['dimensions']
        if 'materials' in data and isinstance(data['materials'], list):
            product.materials = data['materials']
        if 'image_url' in data:
            product.image_url = data['image_url']
        if 'voice_description' in data:
            product.voice_description = str(data['voice_description']).strip() if data['voice_description'] else None
        if 'description_language' in data:
            lang = str(data['description_language']).strip().lower()
            if lang in ('te', 'hi', 'en'):
                product.description_language = lang

        product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Product updated successfully.',
                'product': product.to_dict()
            }, 200
        except Exception:
            db.session.rollback()
            return {'status': 'error', 'message': 'Failed to update product.'}, 500

    @staticmethod
    def delete_product(user_id: str, product_id: str) -> tuple[dict, int]:
        """Delete product with strict ownership verification."""
        if not is_valid_uuid(product_id):
            return {'status': 'error', 'message': 'Invalid product ID format.'}, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        try:
            db.session.delete(product)
            db.session.commit()
            return {'status': 'success', 'message': 'Product deleted successfully.'}, 200
        except Exception:
            db.session.rollback()
            return {'status': 'error', 'message': 'Failed to delete product.'}, 500

    @staticmethod
    def get_categories() -> tuple[dict, int]:
        """Retrieve list of all craft categories."""
        cats = Category.query.order_by(Category.name.asc()).all()
        return {
            'status': 'success',
            'categories': [c.to_dict() for c in cats]
        }, 200

    @staticmethod
    def get_enquiries(user_id: str, params: dict = None) -> tuple[dict, int]:
        """Retrieve buyer enquiries for the authenticated artisan."""
        from app.services.enquiry_service import EnquiryService
        return EnquiryService.get_artisan_enquiries(user_id, params)

    # -------------------------------------------------------------
    # Product Image Upload & Validation
    # -------------------------------------------------------------
    ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
    MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

    @classmethod
    def upload_product_image(cls, user_id: str, file, form_data: dict = None) -> tuple[dict, int]:
        """
        Validates and stores artisan product photographs.
        1. Checks file presence.
        2. Validates extension against {jpg, jpeg, png, webp}.
        3. Validates file size (<= 5MB).
        4. Validates magic bytes and format with Pillow (rejects corrupt/unsupported images).
        5. Discards user filename and creates safe UUID filename.
        6. Saves file into configured UPLOAD_FOLDER.
        7. If product_id is provided, checks artisan ownership and links image_url.
        8. If title is provided, creates a new product with the image.
        9. Returns JSON with image_url and relative path.
        """
        form_data = form_data or {}

        if not file or not getattr(file, 'filename', None):
            return {
                'status': 'error',
                'message': 'No image file was provided. Please choose a photograph to upload.'
            }, 400

        # Validate file extension
        original_filename = secure_filename(file.filename)
        if '.' not in original_filename:
            return {
                'status': 'error',
                'message': 'Image file must have an extension (.jpg, .jpeg, .png, or .webp).'
            }, 400

        ext = original_filename.rsplit('.', 1)[1].lower()
        if ext not in cls.ALLOWED_IMAGE_EXTENSIONS:
            return {
                'status': 'error',
                'message': f"Unsupported file extension '.{ext}'. Only JPG, JPEG, PNG, and WEBP images are supported."
            }, 400

        # Normalize extension: jpeg -> jpg
        if ext == 'jpeg':
            ext = 'jpg'

        # Validate file size (<= 5MB)
        try:
            file.seek(0, os.SEEK_END)
            file_size = file.tell()
            file.seek(0)
        except Exception:
            file_size = 0

        if file_size == 0:
            return {
                'status': 'error',
                'message': 'The uploaded image file is empty (0 bytes).'
            }, 400

        if file_size > cls.MAX_FILE_SIZE:
            return {
                'status': 'error',
                'error': 'FileTooLarge',
                'message': 'File size exceeds the 5 MB limit. Please select a smaller photo.'
            }, 400

        # Validate image integrity and magic bytes using Pillow
        try:
            img = Image.open(file)
            img.verify()
            detected_format = (img.format or '').upper()
            if detected_format not in ('JPEG', 'PNG', 'WEBP'):
                return {
                    'status': 'error',
                    'message': f"Invalid image format detected ({detected_format}). Only JPEG, PNG, and WEBP are accepted."
                }, 400
            # Reset file stream pointer after Pillow verify()
            file.seek(0)
        except Exception:
            return {
                'status': 'error',
                'message': 'The uploaded file is not a valid or readable photograph. Please select a valid image.'
            }, 400

        # Generate secure UUID filename and persist (Cloudinary in cloud, local disk in dev)
        unique_filename = f"{uuid.uuid4().hex}.{ext}"
        mime_map = {'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}
        content_type = mime_map.get(ext, 'image/jpeg')

        try:
            file.seek(0)
            file_bytes = file.read()
        except Exception as e:
            return {
                'status': 'error',
                'message': safe_error_message('Failed to read uploaded image file', e)
            }, 500

        stored_url, upload_err = StorageService.upload_image_bytes(
            file_bytes,
            unique_filename,
            content_type=content_type,
        )
        if upload_err or not stored_url:
            return {
                'status': 'error',
                'message': upload_err or 'Failed to save image file on server.'
            }, 500

        destination_path = StorageService.resolve_local_path(unique_filename) if stored_url.startswith('/api/uploads/') else None
        relative_url = stored_url

        # Case 1: Update an existing product
        product_id = form_data.get('product_id')
        if product_id:
            product = db.session.get(Product, product_id)
            if not product:
                if destination_path and os.path.exists(destination_path):
                    os.remove(destination_path)
                return {'status': 'error', 'message': 'Product not found.'}, 404

            if str(product.artisan_id) != str(user_id):
                if destination_path and os.path.exists(destination_path):
                    os.remove(destination_path)
                return {
                    'status': 'error',
                    'error': 'Forbidden',
                    'message': 'You do not have permission to modify this product.'
                }, 403

            product.image_url = relative_url
            if 'voice_description' in form_data:
                product.voice_description = str(form_data['voice_description']).strip() if form_data['voice_description'] else None
            if 'description_language' in form_data:
                lang = str(form_data['description_language']).strip().lower()
                if lang in ('te', 'hi', 'en'):
                    product.description_language = lang
            product.updated_at = datetime.now(timezone.utc)
            try:
                db.session.commit()
                return {
                    'status': 'success',
                    'message': 'Product photo updated successfully.',
                    'image_url': relative_url,
                    'filename': unique_filename,
                    'product': product.to_dict()
                }, 200
            except Exception:
                db.session.rollback()
                if destination_path and os.path.exists(destination_path):
                    os.remove(destination_path)
                return {'status': 'error', 'message': 'Failed to associate image with product in database.'}, 500

        # Case 2: Create product if product title is provided
        title = form_data.get('title')
        if title and str(title).strip():
            product_payload = {
                'title': str(title).strip(),
                'category_id': form_data.get('category_id'),
                'base_price': form_data.get('base_price'),
                'suggested_market_price': form_data.get('suggested_market_price'),
                'stock_quantity': form_data.get('stock_quantity', 1),
                'status': form_data.get('status', 'draft'),
                'story': form_data.get('story'),
                'description': form_data.get('description'),
                'dimensions': form_data.get('dimensions'),
                'image_url': relative_url,
                'voice_description': form_data.get('voice_description'),
                'description_language': form_data.get('description_language', 'en'),
            }
            res, status_code = cls.create_product(user_id, product_payload)
            if status_code != 201:
                if destination_path and os.path.exists(destination_path):
                    os.remove(destination_path)
                return res, status_code
            return {
                'status': 'success',
                'message': 'Product and image uploaded successfully.',
                'image_url': relative_url,
                'filename': unique_filename,
                'product': res.get('product')
            }, 201

        # Case 3: Standalone image upload (pre-upload before saving product)
        return {
            'status': 'success',
            'message': 'Image uploaded successfully.',
            'image_url': relative_url,
            'filename': unique_filename
        }, 201
