"""
Automated Test Suite for Milestone 5: Artisan Product Image Upload.
Validates multi-format uploads (JPG, PNG, WEBP), magic byte verification with Pillow,
5MB size enforcement, UUID filename sanitization, static serving, and multi-tenant security.
"""
import io
import os
import uuid
import unittest
import sys
from pathlib import Path
from PIL import Image

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product


class Milestone5UploadTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
        cls.created_files = []

        # 1. Register Artisan 1
        suffix1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"artisan_upload_{suffix1}@crafts.org"
        reg1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Lakshmi Devi",
            "role": "artisan",
            "preferred_language": "hi"
        }).get_json()
        cls.artisan1_token = reg1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}

        # 2. Register Artisan 2 (for multi-tenant isolation tests)
        suffix2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"artisan2_upload_{suffix2}@crafts.org"
        reg2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Ramesh Kumar",
            "role": "artisan",
            "preferred_language": "te"
        }).get_json()
        cls.artisan2_token = reg2['access_token']
        cls.artisan2_headers = {"Authorization": f"Bearer {cls.artisan2_token}"}

        # 3. Register Buyer (for role authorization tests)
        suffix3 = uuid.uuid4().hex[:8]
        cls.buyer_email = f"buyer_upload_{suffix3}@store.org"
        reg3 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer_email,
            "password": "Password123!",
            "full_name": "Anita Sharma",
            "role": "buyer",
            "preferred_language": "en"
        }).get_json()
        cls.buyer_token = reg3['access_token']
        cls.buyer_headers = {"Authorization": f"Bearer {cls.buyer_token}"}

    @classmethod
    def tearDownClass(cls):
        """Clean up any test upload files created on disk."""
        upload_folder = cls.app.config.get('UPLOAD_FOLDER')
        if upload_folder:
            for fname in cls.created_files:
                fpath = os.path.join(upload_folder, fname)
                if os.path.exists(fpath):
                    try:
                        os.remove(fpath)
                    except OSError:
                        pass

    @staticmethod
    def _generate_test_image(format_name='JPEG', size=(120, 120), color='crimson'):
        """Generates a valid in-memory image bytes buffer."""
        buf = io.BytesIO()
        mode = 'RGBA' if format_name.upper() == 'PNG' else 'RGB'
        img = Image.new(mode, size, color=color)
        img.save(buf, format=format_name)
        buf.seek(0)
        return buf

    def test_01_upload_valid_jpeg_and_static_serve(self):
        """Verify successful upload of JPG image and retrieval via static route."""
        img_buf = self._generate_test_image('JPEG', color='teal')
        data = {
            'file': (img_buf, 'handmade_pottery.jpg', 'image/jpeg')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 201)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'success')
        self.assertIn('image_url', res_data)
        self.assertIn('filename', res_data)

        filename = res_data['filename']
        self.created_files.append(filename)
        self.assertTrue(filename.endswith('.jpg'))
        self.assertEqual(res_data['image_url'], f"/api/uploads/products/{filename}")

        # Verify static file serving route
        serve_res = self.client.get(f"/api/uploads/products/{filename}")
        self.assertEqual(serve_res.status_code, 200)
        self.assertIn('image/jpeg', serve_res.content_type)
        self.assertGreater(len(serve_res.data), 0)
        serve_res.close()

    def test_02_upload_valid_png(self):
        """Verify successful upload of PNG image."""
        img_buf = self._generate_test_image('PNG', color=(255, 128, 0, 255))
        data = {
            'image': (img_buf, 'woodcarving_design.png', 'image/png')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 201)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'success')
        filename = res_data['filename']
        self.created_files.append(filename)
        self.assertTrue(filename.endswith('.png'))

    def test_03_upload_valid_webp(self):
        """Verify successful upload of WEBP image."""
        img_buf = self._generate_test_image('WEBP', color='indigo')
        data = {
            'file': (img_buf, 'saree_pattern.webp', 'image/webp')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 201)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'success')
        filename = res_data['filename']
        self.created_files.append(filename)
        self.assertTrue(filename.endswith('.webp'))

    def test_04_reject_invalid_extension(self):
        """Verify rejection of non-image file extensions (e.g. .txt, .pdf)."""
        fake_text = io.BytesIO(b"Artisan price list and notes")
        data = {
            'file': (fake_text, 'notes.txt', 'text/plain')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 400)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'error')
        self.assertIn("Unsupported file extension", res_data['message'])

    def test_05_reject_corrupted_image_magic_bytes(self):
        """Verify Pillow magic bytes verification rejects fake/corrupted images."""
        corrupt_bytes = io.BytesIO(b"NOT_A_VALID_JPEG_HEADER_CORRUPT_BYTES_DATA")
        data = {
            'file': (corrupt_bytes, 'fake_photo.jpg', 'image/jpeg')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 400)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'error')
        self.assertIn("not a valid or readable photograph", res_data['message'])

    def test_06_reject_oversized_file(self):
        """Verify rejection of files exceeding the 5 MB limit."""
        oversized_data = io.BytesIO(b"A" * (6 * 1024 * 1024))  # 6 MB
        data = {
            'file': (oversized_data, 'huge_photo.jpg', 'image/jpeg')
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        # Flask 413 or Service 400
        self.assertIn(res.status_code, [400, 413])
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'error')
        self.assertIn('5 MB', res_data['message'])

    def test_07_static_route_404_on_missing_file(self):
        """Verify static file serving returns 404 for nonexistent filename."""
        res = self.client.get('/api/uploads/products/non_existent_file_987654.jpg')
        self.assertEqual(res.status_code, 404)

    def test_08_upload_linked_to_existing_product(self):
        """Verify uploading an image directly to an existing product updates the DB record."""
        # Create product first
        prod_res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json={
            "title": "Dokra Brass Tribal Figurine",
            "base_price": 1450.00,
            "status": "draft"
        })
        self.assertEqual(prod_res.status_code, 201)
        prod_id = prod_res.get_json()['product']['id']

        # Upload image targeting this product
        img_buf = self._generate_test_image('JPEG', color='gold')
        data = {
            'file': (img_buf, 'dokra_brass.jpg', 'image/jpeg'),
            'product_id': prod_id
        }

        upload_res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(upload_res.status_code, 200)
        res_data = upload_res.get_json()
        self.assertEqual(res_data['status'], 'success')
        self.created_files.append(res_data['filename'])

        # Verify DB product now has the image_url
        get_res = self.client.get(f"/api/artisan/products/{prod_id}", headers=self.artisan1_headers)
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.get_json()['product']['image_url'], res_data['image_url'])

    def test_09_multi_tenant_isolation(self):
        """Verify an artisan cannot upload or overwrite an image on another artisan's product."""
        # Artisan 1 creates a product
        prod_res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json={
            "title": "Kalamkari Hand-Painted Fabric",
            "base_price": 3200.00
        })
        prod_id = prod_res.get_json()['product']['id']

        # Artisan 2 attempts to upload image to Artisan 1's product
        img_buf = self._generate_test_image('JPEG', color='purple')
        data = {
            'file': (img_buf, 'malicious_overwrite.jpg', 'image/jpeg'),
            'product_id': prod_id
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan2_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json()['error'], 'Forbidden')

    def test_10_unauthenticated_upload_rejected(self):
        """Verify unauthenticated upload requests return 401."""
        img_buf = self._generate_test_image('JPEG')
        res = self.client.post(
            '/api/artisan/products/upload',
            data={'file': (img_buf, 'unauth.jpg', 'image/jpeg')},
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 401)

    def test_11_buyer_cannot_upload_product_image(self):
        """Verify buyer role is rejected with 403 Forbidden."""
        img_buf = self._generate_test_image('JPEG')
        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.buyer_headers,
            data={'file': (img_buf, 'buyer_attempt.jpg', 'image/jpeg')},
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 403)

    def test_12_create_product_with_telugu_voice_description(self):
        """Verify saving and retrieving product with Telugu voice transcript and language metadata."""
        telugu_payload = {
            "title": "పోచంపల్లి ఇక్కత్ పట్టు చీర",
            "voice_description": "ఈ పట్టు చీర సాంప్రదాయ పోచంపల్లి ఇక్కత్ శైలిలో సహజ రంగులతో నేయబడింది. దీనికి 3 వారాల సమయం పట్టింది.",
            "description_language": "te",
            "base_price": 5400.00,
            "status": "draft"
        }
        res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json=telugu_payload)
        self.assertEqual(res.status_code, 201)
        data = res.get_json()['product']
        self.assertEqual(data['title'], "పోచంపల్లి ఇక్కత్ పట్టు చీర")
        self.assertEqual(data['description_language'], 'te')
        self.assertEqual(data['voice_description'], telugu_payload['voice_description'])

        # Verify database persistence
        get_res = self.client.get(f"/api/artisan/products/{data['id']}", headers=self.artisan1_headers)
        self.assertEqual(get_res.status_code, 200)
        persisted = get_res.get_json()['product']
        self.assertEqual(persisted['voice_description'], telugu_payload['voice_description'])
        self.assertEqual(persisted['description_language'], 'te')

    def test_13_create_product_with_hindi_voice_description(self):
        """Verify saving and retrieving product with Hindi voice transcript."""
        hindi_payload = {
            "title": "हस्तनिर्मित मिट्टी का चाय सेट",
            "voice_description": "यह मिट्टी का सेट पारंपरिक कुम्हार द्वारा चाक पर हाथ से बनाया गया है और प्राकृतिक भट्टी में पकाया गया है।",
            "description_language": "hi",
            "base_price": 850.00,
            "status": "listed"
        }
        res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json=hindi_payload)
        self.assertEqual(res.status_code, 201)
        data = res.get_json()['product']
        self.assertEqual(data['description_language'], 'hi')
        self.assertEqual(data['voice_description'], hindi_payload['voice_description'])

    def test_14_create_product_with_english_voice_description(self):
        """Verify saving and retrieving product with English voice transcript."""
        english_payload = {
            "title": "Handcrafted Rosewood Keepsake Box",
            "voice_description": "Carved from seasoned rosewood with floral brass inlay by skilled heritage artisans.",
            "description_language": "en",
            "base_price": 1200.00,
            "status": "draft"
        }
        res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json=english_payload)
        self.assertEqual(res.status_code, 201)
        data = res.get_json()['product']
        self.assertEqual(data['description_language'], 'en')
        self.assertEqual(data['voice_description'], english_payload['voice_description'])

    def test_15_update_product_voice_transcript_and_language(self):
        """Verify editing voice transcript and language on an existing product."""
        # 1. Create product
        create_res = self.client.post('/api/artisan/products', headers=self.artisan1_headers, json={
            "title": "Kondapalli Wooden Toy Soldier",
            "voice_description": "Draft voice note",
            "description_language": "en",
            "base_price": 600.00
        })
        prod_id = create_res.get_json()['product']['id']

        # 2. Update with edited Telugu transcript
        updated_transcript = "కొండపల్లి తెల్ల పొనికి చెక్కతో చేసిన సాంప్రదాయ బొమ్మ. సహజ రంగులు ఉపయోగించబడ్డాయి."
        update_res = self.client.put(f"/api/artisan/products/{prod_id}", headers=self.artisan1_headers, json={
            "voice_description": updated_transcript,
            "description_language": "te"
        })
        self.assertEqual(update_res.status_code, 200)
        updated = update_res.get_json()['product']
        self.assertEqual(updated['voice_description'], updated_transcript)
        self.assertEqual(updated['description_language'], 'te')

    def test_16_upload_image_with_multilingual_voice_description(self):
        """Verify atomic image upload and voice description product creation."""
        img_buf = self._generate_test_image('JPEG', color='maroon')
        data = {
            'file': (img_buf, 'bidri_vase.jpg', 'image/jpeg'),
            'title': 'Bidriware Silver Inlay Flower Vase',
            'base_price': '2800.00',
            'voice_description': 'सफेद चांदी के तारों से जड़ा हुआ पारंपरिक बिदरी फूलदान।',
            'description_language': 'hi',
            'status': 'draft'
        }

        res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan1_headers,
            data=data,
            content_type='multipart/form-data'
        )
        self.assertEqual(res.status_code, 201)
        res_data = res.get_json()
        self.assertEqual(res_data['status'], 'success')
        self.created_files.append(res_data['filename'])

        product = res_data['product']
        self.assertEqual(product['title'], 'Bidriware Silver Inlay Flower Vase')
        self.assertEqual(product['description_language'], 'hi')
        self.assertEqual(product['voice_description'], 'सफेद चांदी के तारों से जड़ा हुआ पारंपरिक बिदरी फूलदान।')
        self.assertTrue(product['image_url'].startswith('/api/uploads/products/'))



if __name__ == '__main__':
    unittest.main()
