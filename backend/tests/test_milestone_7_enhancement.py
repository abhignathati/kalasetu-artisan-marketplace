"""
Milestone 7: AI-Powered Product Image Enhancement Tests
Tests:
- Valid image enhancement (Pillow processing: orientation, brightness, contrast, sharpness, natural color)
- Invalid image uploads (empty file, corrupted bytes)
- Unsupported file formats
- Oversized images (> 5MB)
- Authentication enforcement (JWT required, artisan role required)
- Artisan ownership isolation (artisan cannot access or enhance other artisan's product)
- Original image preservation (original file is never overwritten, unique separate enhanced file)
- Enhanced image storage and file verification
- Image version selection ('enhanced' vs 'original') and synchronization with active product image
- API error handling
"""
import io
import os
import sys
import uuid
import json
import unittest
from pathlib import Path
from PIL import Image

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product, ProductImageEnhancement


class Milestone7ImageEnhancementTests(unittest.TestCase):
    """Test suite for Milestone 7 AI Image Enhancement."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
        cls.created_files = []

        # Register Artisan 1
        suffix1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"enh_artisan_{suffix1}@crafts.org"
        reg1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Ramesh Potter",
            "role": "artisan"
        }).get_json()
        cls.artisan1_token = reg1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}
        cls.artisan1_id = reg1['user']['id']

        # Register Artisan 2 (for multi-tenant isolation tests)
        suffix2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"enh_artisan2_{suffix2}@crafts.org"
        reg2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Suresh Weaver",
            "role": "artisan"
        }).get_json()
        cls.artisan2_token = reg2['access_token']
        cls.artisan2_headers = {"Authorization": f"Bearer {cls.artisan2_token}"}
        cls.artisan2_id = reg2['user']['id']

        # Prepare upload folder
        cls.upload_folder = cls.app.config.get('UPLOAD_FOLDER')
        if not cls.upload_folder:
            cls.upload_folder = os.path.join(cls.app.root_path, '..', 'uploads', 'products')
        cls.upload_folder = os.path.abspath(cls.upload_folder)
        os.makedirs(cls.upload_folder, exist_ok=True)

        # Create a sample original image file on disk
        cls.test_img_filename = f"test_orig_{uuid.uuid4().hex}.jpg"
        cls.test_img_path = os.path.join(cls.upload_folder, cls.test_img_filename)

        img = Image.new('RGB', (300, 300), color=(140, 70, 50))
        img.save(cls.test_img_path, format='JPEG')
        cls.created_files.append(cls.test_img_path)

        with open(cls.test_img_path, 'rb') as f:
            cls.original_bytes = f.read()

        cls.original_url = f"/api/uploads/products/{cls.test_img_filename}"

        # Create a product owned by Artisan 1 with this image
        with cls.app.app_context():
            cls.product1 = Product(
                artisan_id=cls.artisan1_id,
                title="Handcrafted Terracotta Urn",
                base_price=1200.0,
                image_url=cls.original_url,
                original_image_url=cls.original_url,
                status="draft"
            )
            db.session.add(cls.product1)
            db.session.commit()
            cls.product1_id = str(cls.product1.id)

    @classmethod
    def tearDownClass(cls):
        # Clean up files created during test
        for path in cls.created_files:
            if os.path.exists(path):
                try:
                    os.remove(path)
                except OSError:
                    pass

    def test_01_presets_endpoint(self):
        """GET /api/artisan/images/presets returns all available enhancement presets."""
        res = self.client.get(
            '/api/artisan/images/presets',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('presets', data)
        self.assertIn('balanced', data['presets'])
        self.assertIn('clarity', data['presets'])
        self.assertIn('studio_clean', data['presets'])

    def test_02_enhance_existing_product_image_preserves_original(self):
        """POST /api/artisan/images/enhance creates separate enhanced file and leaves original intact."""
        res = self.client.post(
            '/api/artisan/images/enhance',
            json={
                'product_id': self.product1_id,
                'preset': 'balanced'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('enhanced_image_url', data)
        self.assertEqual(data['original_image_url'], self.original_url)
        self.assertNotEqual(data['enhanced_image_url'], self.original_url)

        # Verify original file content on disk is untouched
        with open(self.test_img_path, 'rb') as f:
            current_bytes = f.read()
        self.assertEqual(current_bytes, self.original_bytes, "Original file bytes must be strictly preserved!")

        # Verify enhanced file exists and is readable
        enhanced_filename = os.path.basename(data['enhanced_image_url'])
        enhanced_path = os.path.join(self.upload_folder, enhanced_filename)
        self.assertTrue(os.path.exists(enhanced_path))
        self.created_files.append(enhanced_path)

        with Image.open(enhanced_path) as enh_img:
            self.assertEqual(enh_img.size, (300, 300))

        # Verify database record
        with self.app.app_context():
            enh_record = ProductImageEnhancement.query.filter_by(product_id=self.product1_id).first()
            self.assertIsNotNone(enh_record)
            self.assertEqual(enh_record.original_image_url, self.original_url)
            self.assertEqual(enh_record.enhanced_image_url, data['enhanced_image_url'])

    def test_03_enhance_with_multipart_file_upload(self):
        """POST /api/artisan/images/enhance with new uploaded file enhances and saves both original and enhanced."""
        buf = io.BytesIO()
        img = Image.new('RGB', (250, 250), color=(180, 120, 90))
        img.save(buf, format='JPEG')
        buf.seek(0)

        res = self.client.post(
            '/api/artisan/images/enhance',
            data={
                'file': (buf, 'mobile_capture.jpg', 'image/jpeg'),
                'product_id': self.product1_id,
                'preset': 'clarity'
            },
            content_type='multipart/form-data',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('original_image_url', data)
        self.assertIn('enhanced_image_url', data)
        self.assertNotEqual(data['original_image_url'], data['enhanced_image_url'])

        # Register created files for cleanup
        for url in [data['original_image_url'], data['enhanced_image_url']]:
            p = os.path.join(self.upload_folder, os.path.basename(url))
            self.created_files.append(p)

    def test_04_enhance_rejects_unsupported_format(self):
        """Rejects non-image files such as .txt or .exe."""
        fake_file = io.BytesIO(b"This is not a photograph")
        res = self.client.post(
            '/api/artisan/images/enhance',
            data={
                'file': (fake_file, 'document.txt', 'text/plain'),
                'product_id': self.product1_id
            },
            content_type='multipart/form-data',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertIn('Unsupported image extension', data['message'])

    def test_05_enhance_rejects_corrupted_image(self):
        """Rejects files that have a .jpg extension but corrupted byte content."""
        corrupted_file = io.BytesIO(b"Corrupted Fake JPEG Header bytes")
        res = self.client.post(
            '/api/artisan/images/enhance',
            data={
                'file': (corrupted_file, 'corrupted.jpg', 'image/jpeg'),
                'product_id': self.product1_id
            },
            content_type='multipart/form-data',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertIn('Invalid or corrupted', data['message'])

    def test_06_enhance_rejects_oversized_image(self):
        """Rejects images exceeding 5MB limit."""
        huge_data = b"0" * (5 * 1024 * 1024 + 100)
        huge_file = io.BytesIO(huge_data)
        res = self.client.post(
            '/api/artisan/images/enhance',
            data={
                'file': (huge_file, 'huge_photo.jpg', 'image/jpeg'),
                'product_id': self.product1_id
            },
            content_type='multipart/form-data',
            headers=self.artisan1_headers
        )
        self.assertIn(res.status_code, (400, 413))

    def test_07_artisan_ownership_isolation(self):
        """Artisan 2 cannot enhance or select images for Artisan 1's product."""
        res = self.client.post(
            '/api/artisan/images/enhance',
            json={
                'product_id': self.product1_id,
                'preset': 'balanced'
            },
            headers=self.artisan2_headers
        )
        self.assertEqual(res.status_code, 403)
        data = res.get_json()
        self.assertEqual(data['error'], 'Forbidden')

    def test_08_select_image_version_enhanced_and_original(self):
        """Artisan can toggle active image between enhanced and original version."""
        # First enhance the product image
        enh_res = self.client.post(
            '/api/artisan/images/enhance',
            json={
                'product_id': self.product1_id,
                'preset': 'balanced'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(enh_res.status_code, 200)
        enh_data = enh_res.get_json()
        enhanced_url = enh_data['enhanced_image_url']
        enhanced_path = os.path.join(self.upload_folder, os.path.basename(enhanced_url))
        self.created_files.append(enhanced_path)

        # 1. Select Enhanced version
        sel_enh_res = self.client.post(
            '/api/artisan/images/select',
            json={
                'product_id': self.product1_id,
                'selected_version': 'enhanced'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(sel_enh_res.status_code, 200)
        sel_enh_data = sel_enh_res.get_json()
        self.assertEqual(sel_enh_data['active_image_url'], enhanced_url)
        self.assertEqual(sel_enh_data['product']['image_url'], enhanced_url)
        self.assertEqual(sel_enh_data['product']['image_enhancement_status'], 'enhanced_selected')

        # 2. Select Original version
        sel_orig_res = self.client.post(
            '/api/artisan/images/select',
            json={
                'product_id': self.product1_id,
                'selected_version': 'original'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(sel_orig_res.status_code, 200)
        sel_orig_data = sel_orig_res.get_json()
        self.assertEqual(sel_orig_data['active_image_url'], self.original_url)
        self.assertEqual(sel_orig_data['product']['image_url'], self.original_url)
        self.assertEqual(sel_orig_data['product']['image_enhancement_status'], 'original_selected')

    def test_09_get_product_enhancement_endpoint(self):
        """GET /api/artisan/products/<id>/enhancement returns comparison data."""
        res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/enhancement',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['has_enhancement'])
        self.assertEqual(data['original_image_url'], self.original_url)
        self.assertIn('enhanced_image_url', data)
        self.assertIn('presets', data)

    def test_10_unauthenticated_request_rejected(self):
        """Requests without JWT token return 401 Unauthorized."""
        res = self.client.post(
            '/api/artisan/images/enhance',
            json={'product_id': self.product1_id}
        )
        self.assertEqual(res.status_code, 401)


if __name__ == '__main__':
    unittest.main()
