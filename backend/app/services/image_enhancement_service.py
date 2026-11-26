"""
AI-Powered Product Image Enhancement Service.
Applies professional marketplace enhancements using Pillow:
- Auto orientation correction (EXIF transpose)
- Adaptive lighting & brightness balancing
- Dynamic range and gentle contrast enhancement
- Texture, weave, and embroidery sharpness with UnsharpMask
- Natural color preservation (never distorting authentic craft dyes or fabrics)
- Noise reduction in flat areas
- Optional clean studio framing and presentation backdrops
- Strict preservation of original images with separate storage and audit tracking.
"""
import io
import os
import uuid
import json
import mimetypes
from datetime import datetime, timezone
from PIL import Image, ImageEnhance, ImageFilter, ImageOps, ImageStat
from flask import current_app
from werkzeug.utils import secure_filename
from extensions import db
from app.models.product import Product, ProductImageEnhancement
from app.models.user import User
from app.services.storage_service import StorageService
from app.utils.errors import safe_error_message


class ImageEnhancementService:
    """Orchestrates image validation, non-destructive enhancement, and version management."""

    ALLOWED_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
    MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB

    PRESETS = {
        'balanced': {
            'label': 'Studio Balanced',
            'description': 'Balanced lighting, micro-contrast, and texture clarity while preserving natural craft tones.',
            'brightness_mult': 1.0,
            'contrast_mult': 1.12,
            'sharpness_mult': 1.28,
            'color_mult': 1.06,
            'background_mode': 'original'
        },
        'clarity': {
            'label': 'Crisp Detail & Weave',
            'description': 'Amplifies sharpness and micro-textures for handlooms, intricate embroidery, and carvings.',
            'brightness_mult': 1.02,
            'contrast_mult': 1.15,
            'sharpness_mult': 1.45,
            'color_mult': 1.05,
            'background_mode': 'original'
        },
        'studio_light': {
            'label': 'Studio Light & Bright',
            'description': 'Lifts deep shadows and balances uneven lighting for indoor or dim mobile captures.',
            'brightness_mult': 1.18,
            'contrast_mult': 1.10,
            'sharpness_mult': 1.25,
            'color_mult': 1.06,
            'background_mode': 'original'
        },
        'vivid': {
            'label': 'Natural Dye Richness',
            'description': 'Gently enriches authentic vegetable dyes, indigo, and terracotta tones without hue shifts.',
            'brightness_mult': 1.04,
            'contrast_mult': 1.14,
            'sharpness_mult': 1.26,
            'color_mult': 1.12,
            'background_mode': 'original'
        },
        'studio_clean': {
            'label': 'Studio Clean Framing',
            'description': 'Applies balanced studio lighting and frames product on an authentic neutral artisan backdrop.',
            'brightness_mult': 1.08,
            'contrast_mult': 1.12,
            'sharpness_mult': 1.28,
            'color_mult': 1.06,
            'background_mode': 'studio_cream'
        }
    }

    @classmethod
    def get_upload_folder(cls) -> str:
        """Returns the configured or default product upload folder path."""
        folder = current_app.config.get('UPLOAD_FOLDER')
        if not folder:
            folder = os.path.join(current_app.root_path, '..', 'uploads', 'products')
        folder = os.path.abspath(folder)
        os.makedirs(folder, exist_ok=True)
        return folder

    @classmethod
    def resolve_disk_path(cls, image_url: str) -> str:
        """Converts a relative URL like /api/uploads/products/abc.jpg to absolute disk path."""
        if not image_url:
            return None
        filename = os.path.basename(image_url.split('?')[0])
        # Prevent directory traversal
        filename = secure_filename(filename)
        upload_folder = cls.get_upload_folder()
        return os.path.join(upload_folder, filename)

    @classmethod
    def process_pil_enhancement(cls, img: Image.Image, preset: str = 'balanced', options: dict = None) -> tuple[Image.Image, dict]:
        """
        Executes the non-destructive visual enhancement pipeline using Pillow.
        Never distorts original craft patterns, embroidery, or natural dyes.
        """
        options = options or {}
        preset_cfg = cls.PRESETS.get(preset, cls.PRESETS['balanced'])

        # 1. Orientation correction from mobile EXIF tags
        img = ImageOps.exif_transpose(img)

        # 2. Mode conversion: convert palette or grayscale to RGB/RGBA
        if img.mode in ('RGBA', 'LA') or (img.mode == 'P' and 'transparency' in img.info):
            working_img = img.convert('RGBA')
        else:
            working_img = img.convert('RGB')

        # 3. Analyze scene luminance for adaptive lighting
        gray = working_img.convert('L')
        stat = ImageStat.Stat(gray)
        mean_lum = stat.mean[0] if stat.mean else 120.0

        # Calculate adaptive baseline factors
        if mean_lum < 85:
            # Underexposed / dim lighting
            base_brightness = min(1.28, 110.0 / max(mean_lum, 40.0))
            base_contrast = 1.16
            base_sharpness = 1.35
        elif mean_lum < 130:
            # Average indoor mobile photo
            base_brightness = min(1.15, 125.0 / mean_lum)
            base_contrast = 1.12
            base_sharpness = 1.28
        else:
            # Well-lit photo
            base_brightness = 1.03
            base_contrast = 1.08
            base_sharpness = 1.22

        # Combine with preset multipliers
        final_brightness = base_brightness * preset_cfg.get('brightness_mult', 1.0)
        final_contrast = base_contrast * preset_cfg.get('contrast_mult', 1.0)
        final_sharpness = base_sharpness * preset_cfg.get('sharpness_mult', 1.0)
        final_color = 1.0 * preset_cfg.get('color_mult', 1.06)

        # Apply user overrides if explicitly specified
        if 'brightness' in options and options['brightness'] is not None:
            try:
                final_brightness = max(0.7, min(1.6, float(options['brightness'])))
            except (ValueError, TypeError):
                pass

        if 'contrast' in options and options['contrast'] is not None:
            try:
                final_contrast = max(0.8, min(1.5, float(options['contrast'])))
            except (ValueError, TypeError):
                pass

        if 'sharpness' in options and options['sharpness'] is not None:
            try:
                final_sharpness = max(0.8, min(2.0, float(options['sharpness'])))
            except (ValueError, TypeError):
                pass

        if 'color' in options and options['color'] is not None:
            try:
                final_color = max(0.8, min(1.3, float(options['color'])))
            except (ValueError, TypeError):
                pass

        # 4. Detail & micro-texture enhancement with UnsharpMask
        # Preserves fabric weaves, clay textures, and wood grain without amplifying flat noise
        enhanced = working_img.filter(
            ImageFilter.UnsharpMask(radius=1.5, percent=int(min(final_sharpness * 90, 160)), threshold=3)
        )

        # 5. Apply adaptive lighting and contrast
        enhanced = ImageEnhance.Brightness(enhanced).enhance(final_brightness)
        enhanced = ImageEnhance.Contrast(enhanced).enhance(final_contrast)

        # 6. Apply natural color boost (strictly preserving natural hue)
        enhanced = ImageEnhance.Color(enhanced).enhance(final_color)

        # 7. Additional micro-sharpness for fine edges
        if final_sharpness > 1.2:
            edge_boost = min(1.3, 1.0 + (final_sharpness - 1.0) * 0.4)
            enhanced = ImageEnhance.Sharpness(enhanced).enhance(edge_boost)

        # 8. Studio Framing / Clean Backdrop (if selected)
        bg_mode = options.get('background_mode') or preset_cfg.get('background_mode', 'original')
        if bg_mode in ('studio_cream', 'studio_white'):
            w, h = enhanced.size
            pad_x = max(16, int(w * 0.04))
            pad_y = max(16, int(h * 0.04))
            new_w = w + (pad_x * 2)
            new_h = h + (pad_y * 2)

            bg_rgb = (250, 247, 242) if bg_mode == 'studio_cream' else (255, 255, 255)
            framed = Image.new('RGB', (new_w, new_h), bg_rgb)
            if enhanced.mode == 'RGBA':
                framed.paste(enhanced, (pad_x, pad_y), enhanced)
            else:
                framed.paste(enhanced, (pad_x, pad_y))
            enhanced = framed
        elif enhanced.mode == 'RGBA':
            # Convert back to RGB on white background if no transparency needed
            bg = Image.new('RGB', enhanced.size, (255, 255, 255))
            bg.paste(enhanced, mask=enhanced.split()[3])
            enhanced = bg

        applied_settings = {
            'preset': preset,
            'mean_luminance': round(mean_lum, 1),
            'brightness_factor': round(final_brightness, 2),
            'contrast_factor': round(final_contrast, 2),
            'sharpness_factor': round(final_sharpness, 2),
            'color_factor': round(final_color, 2),
            'background_mode': bg_mode,
            'dimensions': f"{enhanced.size[0]}x{enhanced.size[1]}"
        }

        return enhanced, applied_settings

    @classmethod
    def enhance_product_image(
        cls,
        user_id: str,
        product_id: str = None,
        image_url: str = None,
        file = None,
        preset: str = 'balanced',
        options: dict = None
    ) -> tuple[dict, int]:
        """
        Enhances a product photograph without overwriting the original.
        - Supports enhancing an existing image by URL / product_id.
        - Supports uploading a new image file and enhancing it directly.
        - Saves enhanced version with a unique UUID filename.
        - Updates product records and enhancement audit table.
        """
        options = options or {}
        upload_folder = cls.get_upload_folder()

        if preset and preset not in cls.PRESETS:
            return {
                'status': 'error',
                'message': f"Invalid enhancement preset '{preset}'. Allowed presets: {', '.join(cls.PRESETS.keys())}."
            }, 400

        product = None
        if product_id:
            product = db.session.get(Product, product_id)
            if not product:
                return {'status': 'error', 'message': 'Product not found.'}, 404
            if str(product.artisan_id) != str(user_id):
                return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        source_bytes = None
        original_relative_url = None

        # Case 1: Uploading a new image file
        if file and getattr(file, 'filename', None):
            filename = secure_filename(file.filename)
            if '.' not in filename:
                return {'status': 'error', 'message': 'File must have a valid image extension.'}, 400

            ext = filename.rsplit('.', 1)[1].lower()
            if ext not in cls.ALLOWED_EXTENSIONS:
                return {
                    'status': 'error',
                    'message': f"Unsupported image extension '.{ext}'. Allowed formats: JPG, JPEG, PNG, WEBP."
                }, 400
            if ext == 'jpeg':
                ext = 'jpg'

            # Validate size
            try:
                file.seek(0, os.SEEK_END)
                size = file.tell()
                file.seek(0)
            except Exception:
                size = 0

            if size == 0:
                return {'status': 'error', 'message': 'Uploaded image file is empty.'}, 400
            if size > cls.MAX_FILE_SIZE_BYTES:
                return {
                    'status': 'error',
                    'error': 'FileTooLarge',
                    'message': 'File size exceeds the 5 MB limit. Please select a smaller photo.'
                }, 400

            # Verify integrity
            try:
                test_img = Image.open(file)
                test_img.verify()
                file.seek(0)
                source_bytes = file.read()
            except Exception:
                return {'status': 'error', 'message': 'Invalid or corrupted image file.'}, 400

            # Save original file (Cloudinary in cloud, local disk in dev)
            orig_uuid = uuid.uuid4().hex
            orig_filename = f"{orig_uuid}.{ext}"
            mime_map = {'jpg': 'image/jpeg', 'png': 'image/png', 'webp': 'image/webp'}
            original_relative_url, orig_err = StorageService.upload_image_bytes(
                source_bytes,
                orig_filename,
                content_type=mime_map.get(ext, 'image/jpeg')
            )
            if orig_err or not original_relative_url:
                return {'status': 'error', 'message': orig_err or 'Failed to store original image.'}, 500

        # Case 2: Enhancing existing product or supplied image_url
        else:
            target_url = image_url or (product.image_url if product else None)
            if not target_url:
                return {
                    'status': 'error',
                    'message': 'No image provided. Please upload an image file or specify an image URL to enhance.'
                }, 400

            source_bytes, _, read_err = StorageService.read_image_bytes(target_url)
            if read_err or not source_bytes:
                return {
                    'status': 'error',
                    'message': 'The specified original image file was not found on the server.'
                }, 404

            original_relative_url = target_url

        # Open and process the original image
        try:
            with Image.open(io.BytesIO(source_bytes)) as orig_pil_img:
                enhanced_pil_img, applied_settings = cls.process_pil_enhancement(
                    orig_pil_img, preset=preset, options=options
                )
        except Exception as e:
            return {
                'status': 'error',
                'message': safe_error_message('Failed during image processing', e)
            }, 500

        # Save enhanced image with a unique filename (never overwrite original!)
        enh_uuid = uuid.uuid4().hex
        enh_filename = f"{enh_uuid}_enhanced.jpg"
        enh_buffer = io.BytesIO()
        try:
            enhanced_pil_img.save(enh_buffer, format='JPEG', quality=95, optimize=True)
            enh_bytes = enh_buffer.getvalue()
        except Exception as e:
            return {'status': 'error', 'message': safe_error_message('Failed to encode enhanced image', e)}, 500

        enhanced_relative_url, enh_err = StorageService.upload_image_bytes(
            enh_bytes,
            enh_filename,
            content_type='image/jpeg'
        )
        if enh_err or not enhanced_relative_url:
            return {'status': 'error', 'message': enh_err or 'Failed to save enhanced image.'}, 500

        enh_disk_path = StorageService.resolve_local_path(enh_filename) if enhanced_relative_url.startswith('/api/uploads/') else None

        # Save to database
        enhancement_record = ProductImageEnhancement(
            product_id=product.id if product else None,
            artisan_id=user_id,
            original_image_url=original_relative_url,
            enhanced_image_url=enhanced_relative_url,
            enhancement_preset=preset,
            enhancement_status='enhanced',
            applied_options=applied_settings
        )
        db.session.add(enhancement_record)

        # Update product image paths if product is linked
        if product:
            product.original_image_url = original_relative_url
            product.enhanced_image_url = enhanced_relative_url
            product.image_enhancement_status = 'enhanced'
            # By default, keep active image_url as original until artisan confirms or selects enhanced
            if not product.image_url:
                product.image_url = enhanced_relative_url
            product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': 'Image successfully enhanced.',
                'original_image_url': original_relative_url,
                'enhanced_image_url': enhanced_relative_url,
                'enhancement': enhancement_record.to_dict(),
                'product': product.to_dict() if product else None
            }, 200
        except Exception as e:
            db.session.rollback()
            # Clean up the newly created local enhanced image file on failure
            if enh_disk_path and os.path.exists(enh_disk_path):
                os.remove(enh_disk_path)
            return {'status': 'error', 'message': safe_error_message('Database save failed', e)}, 500

    @classmethod
    def select_image_version(cls, user_id: str, product_id: str, selected_version: str, enhancement_id: str = None) -> tuple[dict, int]:
        """
        Allows artisan to select either the original or enhanced photograph.
        Updates the product's active image_url, used directly in the marketplace and AI catalog.
        """
        if selected_version not in ('original', 'enhanced'):
            return {
                'status': 'error',
                'message': "Invalid selection. Please choose either 'original' or 'enhanced'."
            }, 400

        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        enhancement = None
        if enhancement_id:
            enhancement = db.session.get(ProductImageEnhancement, enhancement_id)

        if not enhancement:
            # Find latest enhancement for this product
            enhancement = ProductImageEnhancement.query.filter_by(product_id=product.id)\
                .order_by(ProductImageEnhancement.created_at.desc()).first()

        if not enhancement and not (product.original_image_url and product.enhanced_image_url):
            return {
                'status': 'error',
                'message': 'No enhanced version found for this product.'
            }, 400

        original_url = enhancement.original_image_url if enhancement else product.original_image_url
        enhanced_url = enhancement.enhanced_image_url if enhancement else product.enhanced_image_url

        if selected_version == 'enhanced':
            product.image_url = enhanced_url
            product.image_enhancement_status = 'enhanced_selected'
            if enhancement:
                enhancement.enhancement_status = 'selected_enhanced'
                enhancement.updated_at = datetime.now(timezone.utc)
            msg = 'Enhanced photo selected as primary product image.'
        else:
            product.image_url = original_url
            product.image_enhancement_status = 'original_selected'
            if enhancement:
                enhancement.enhancement_status = 'selected_original'
                enhancement.updated_at = datetime.now(timezone.utc)
            msg = 'Original photo retained as primary product image.'

        product.updated_at = datetime.now(timezone.utc)

        try:
            db.session.commit()
            return {
                'status': 'success',
                'message': msg,
                'active_image_url': product.image_url,
                'selected_version': selected_version,
                'product': product.to_dict(),
                'enhancement': enhancement.to_dict() if enhancement else None
            }, 200
        except Exception as e:
            db.session.rollback()
            return {'status': 'error', 'message': safe_error_message('Failed to update image selection', e)}, 500

    @classmethod
    def get_product_enhancement(cls, user_id: str, product_id: str) -> tuple[dict, int]:
        """Fetches the latest enhancement comparison state and options for a product."""
        product = db.session.get(Product, product_id)
        if not product:
            return {'status': 'error', 'message': 'Product not found.'}, 404

        if str(product.artisan_id) != str(user_id):
            return {'status': 'error', 'error': 'Forbidden', 'message': 'You do not own this product.'}, 403

        enhancement = ProductImageEnhancement.query.filter_by(product_id=product.id)\
            .order_by(ProductImageEnhancement.created_at.desc()).first()

        return {
            'status': 'success',
            'product_id': str(product.id),
            'has_enhancement': bool(enhancement or (product.original_image_url and product.enhanced_image_url)),
            'active_image_url': product.image_url,
            'original_image_url': enhancement.original_image_url if enhancement else product.original_image_url,
            'enhanced_image_url': enhancement.enhanced_image_url if enhancement else product.enhanced_image_url,
            'image_enhancement_status': product.image_enhancement_status or 'none',
            'presets': cls.PRESETS,
            'enhancement': enhancement.to_dict() if enhancement else None
        }, 200
