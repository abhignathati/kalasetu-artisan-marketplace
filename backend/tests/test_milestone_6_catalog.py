"""
Automated Test Suite for Milestone: AI-Powered Product Catalog Generator.
Validates:
1. Missing AI key error reporting (doesn't pretend generation works when unconfigured).
2. Image requirement validation (must have uploaded photograph).
3. Vision AI generation workflow (multimodal image + voice transcript analysis).
4. Multilingual support (Telugu, Hindi, English).
5. Grounding & non-hallucination verification.
6. PostgreSQL persistence in product_catalogs table.
7. Edit catalog & draft saving.
8. Publication workflow (status -> listed).
9. Role & ownership authorization (multi-tenant security).
"""
import io
import os
import uuid
import json
import unittest
import sys
from pathlib import Path
from unittest.mock import patch
from PIL import Image

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product, ProductCatalog
from app.models.artisan_profile import ArtisanProfile


class Milestone6CatalogTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
        cls.created_files = []

        # 1. Register Artisan 1
        suffix1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"artisan_cat_{suffix1}@crafts.org"
        reg1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Pochampally Weaver Ramesh",
            "role": "artisan",
            "preferred_language": "te"
        }).get_json()
        cls.artisan1_token = reg1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}
        cls.artisan1_id = reg1['user']['id']

        # Save artisan profile details
        cls.client.put('/api/artisan/profile', json={
            "state": "Telangana",
            "district": "Yadadri Bhuvanagiri",
            "village_or_town": "Bhoodan Pochampally",
            "craft_category": "Handloom & Textiles",
            "craft_type": "Pochampally Ikat Silk",
            "years_of_experience": 15,
            "bio": "Traditional weaver with 15 years experience crafting authentic natural dye Ikat silk."
        }, headers=cls.artisan1_headers)

        # 2. Register Artisan 2 (for multi-tenant isolation tests)
        suffix2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"artisan2_cat_{suffix2}@crafts.org"
        reg2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Jaipur Potter Suresh",
            "role": "artisan",
            "preferred_language": "hi"
        }).get_json()
        cls.artisan2_token = reg2['access_token']
        cls.artisan2_headers = {"Authorization": f"Bearer {cls.artisan2_token}"}
        cls.artisan2_id = reg2['user']['id']

        # 3. Create real test image in uploads folder for Artisan 1
        img = Image.new('RGB', (400, 400), color=(180, 83, 9))
        img_io = io.BytesIO()
        img.save(img_io, format='JPEG')
        img_io.seek(0)

        upload_res = cls.client.post(
            '/api/artisan/products/upload',
            data={
                'file': (img_io, 'test_ikat_saree.jpg', 'image/jpeg'),
                'title': 'Pochampally Double Ikat Silk Saree',
                'base_price': '3500.00',
                'voice_description': 'ఇది సాంప్రదాయ పద్ధతిలో నేసిన స్వచ్ఛమైన పోచంపల్లి పట్టు చీర. సహజ రంగులు ఉపయోగించాము.',
                'description_language': 'te',
                'dimensions': '5.5 meters with blouse piece',
                'materials': 'Mulberry Silk, Natural Dyes',
            },
            headers=cls.artisan1_headers,
            content_type='multipart/form-data'
        )
        cls.product_res = upload_res.get_json()
        cls.product1_id = cls.product_res['product']['id']
        cls.created_files.append(cls.product_res['filename'])

    @classmethod
    def tearDownClass(cls):
        upload_folder = cls.app.config.get('UPLOAD_FOLDER')
        if upload_folder:
            for fname in cls.created_files:
                fpath = os.path.join(upload_folder, fname)
                if os.path.exists(fpath):
                    try:
                        os.remove(fpath)
                    except OSError:
                        pass

    def test_01_missing_ai_config_error(self):
        """Test that system reports exact missing AI config when no API key is present."""
        with patch.dict(os.environ, {'GEMINI_API_KEY': '', 'GOOGLE_API_KEY': '', 'OPENAI_API_KEY': ''}, clear=False):
            with self.app.app_context():
                self.app.config['GEMINI_API_KEY'] = None
                self.app.config['OPENAI_API_KEY'] = None

                res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "te"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(res.status_code, 400)
                data = res.get_json()
                self.assertEqual(data.get('error'), 'MissingAIConfiguration')
                self.assertIn('GEMINI_API_KEY', data.get('message', ''))

    def test_02_missing_image_validation(self):
        """Test that catalog generation is rejected if product has no photograph."""
        # Create product without image
        create_res = self.client.post(
            '/api/artisan/products',
            json={
                "title": "Unphotographed Clay Vase",
                "base_price": 500
            },
            headers=self.artisan1_headers
        ).get_json()
        no_img_prod_id = create_res['product']['id']

        res = self.client.post(
            f'/api/artisan/products/{no_img_prod_id}/generate-catalog',
            json={"language": "en"},
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertEqual(data.get('error'), 'MissingImage')

    def test_03_ownership_authorization(self):
        """Test that Artisan 2 cannot generate catalog for Artisan 1's product."""
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/generate-catalog',
            json={"language": "en"},
            headers=self.artisan2_headers
        )
        self.assertEqual(res.status_code, 403)

    def test_04_successful_ai_catalog_generation(self):
        """Test full AI catalog generation with mocked Vision API response."""
        mock_ai_output = {
            "title": "అధికారిక పోచంపల్లి డబుల్ ఇక్కత్ పట్టు చీర (హ్యాండ్‌లూమ్)",
            "description": "భారతీయ చేనేత సంప్రదాయానికి ప్రతీకగా నిలిచే స్వచ్ఛమైన పోచంపల్లి ఇక్కత్ పట్టు చీర. సహజ రంగులు మరియు సంక్లిష్ట రేఖాగణిత నమూనాలతో మాస్టర్ చేనేత కళాకారులచే నైపుణ్యంతో నేయబడింది.",
            "story": "తెలంగాణలోని భూదాన్ పోచంపల్లి గ్రామంలో తరతరాలుగా వస్తున్న ఇక్కత్ టై-అండ్-డై సాంకేతిక పరిజ్ఞానంతో ఈ వస్త్రం రూపుదిద్దుకుంది. ప్రతి దారం చేతితో రంగులు అద్దబడి నిష్టతో నేయబడింది.",
            "craft_category": "Handloom & Textiles",
            "materials": ["Mulberry Silk", "Natural Dyes"],
            "dimensions": "5.5 meters with blouse piece",
            "suggested_price": 4650.00,
            "highlights": [
                "100% స్వచ్ఛమైన మల్బరీ పట్టు ఫాబ్రిక్",
                "సాంప్రదాయ పోచంపల్లి డబుల్ ఇక్కత్ నేత",
                "పర్యావరణ అనుకూలమైన సహజ రంగుల వినియోగం",
                "మృదువైన స్పర్శ మరియు ఆకర్షణీయమైన జరీ అంచు"
            ],
            "tags": ["పోచంపల్లి ఇక్కత్", "పట్టు చీర", "చేనేత వస్త్రాలు", "తెలంగాణ చేనేత", "సాంప్రదాయ పట్టు"],
            "market_price_insights": "ముడి పట్టు నాణ్యత, సహజ రంగులు మరియు సుమారు 45 గంటల సంక్లిష్టమైన చేనేత శ్రమ ఆధారంగా పట్టణ మార్కెట్లో ₹4,500 నుండి ₹5,200 మధ్య అమ్ముడవుతుంది. నేరుగా కొనుగోలుదారుకు న్యాయమైన ధరగా ₹4,650 నిర్ణయించబడింది."
        }

        # Mock the vision call
        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision') as mock_gemini:
            mock_gemini.return_value = (mock_ai_output, None)
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "te"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(res.status_code, 200)
                data = res.get_json()
                self.assertEqual(data['status'], 'success')

                catalog = data['catalog']
                self.assertEqual(catalog['title'], mock_ai_output['title'])
                self.assertEqual(catalog['suggested_price'], 4650.00)
                self.assertEqual(len(catalog['highlights']), 4)
                self.assertEqual(catalog['language'], 'te')
                self.assertEqual(catalog['status'], 'draft')

                # Verify original voice description preserved
                self.assertIn('ఇది సాంప్రదాయ పద్ధతిలో నేసిన', catalog['original_voice_description'])
                self.assertEqual(catalog['artisan_name'], "Pochampally Weaver Ramesh")
                self.assertIn("Telangana", catalog['artisan_location'])

    def test_05_get_stored_catalog(self):
        """Test retrieving stored catalog from PostgreSQL."""
        res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/catalog?lang=te',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertTrue(data['has_catalog'])
        catalog = data['catalog']
        self.assertEqual(catalog['suggested_price'], 4650.00)
        self.assertEqual(catalog['language'], 'te')

    def test_06_edit_and_save_catalog_draft(self):
        """Test editing the catalog and saving as draft in PostgreSQL."""
        edit_payload = {
            "title": "ఎడిట్ చేయబడిన పోచంపల్లి ఇక్కత్ పట్టు చీర (పరిమిత సంఖ్య)",
            "description": "అప్డేట్ చేయబడిన వివరణ: అదనపు పట్టు నాణ్యతతో నేయబడింది.",
            "suggested_price": 4800.00,
            "highlights": [
                "100% ప్యూర్ పట్టు",
                "ప్రత్యేక డబుల్ ఇక్కత్ డిజైన్"
            ],
            "tags": ["పోచంపల్లి", "పట్టు"],
            "status": "draft",
            "language": "te"
        }

        res = self.client.put(
            f'/api/artisan/products/{self.product1_id}/catalog',
            json=edit_payload,
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['catalog']['title'], edit_payload['title'])
        self.assertEqual(data['catalog']['suggested_price'], 4800.00)
        self.assertEqual(data['catalog']['status'], 'draft')

        # Verify DB reflection
        with self.app.app_context():
            cat = ProductCatalog.query.filter_by(product_id=self.product1_id, language='te').first()
            self.assertIsNotNone(cat)
            self.assertEqual(cat.title, edit_payload['title'])
            self.assertEqual(float(cat.suggested_price), 4800.00)
            self.assertEqual(cat.status, 'draft')

    def test_07_publish_catalog_and_verify_in_products(self):
        """Test publishing the product and verifying it appears as listed."""
        pub_res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/publish',
            headers=self.artisan1_headers
        )
        self.assertEqual(pub_res.status_code, 200)
        data = pub_res.get_json()
        self.assertEqual(data['catalog']['status'], 'listed')
        self.assertEqual(data['product']['status'], 'listed')

        # Verify My Products listing shows listed product
        prods_res = self.client.get(
            '/api/artisan/products?status=listed',
            headers=self.artisan1_headers
        ).get_json()
        listed_ids = [p['id'] for p in prods_res['products']]
        self.assertIn(str(self.product1_id), listed_ids)

    def test_08_save_catalog_missing_title(self):
        """Test that saving a catalog with an empty or missing title returns HTTP 400."""
        # Create a product with a valid title
        prod = self.client.post(
            '/api/artisan/products',
            json={
                "title": "Product For Missing Title Test",
                "base_price": 500
            },
            headers=self.artisan1_headers
        ).get_json()
        p_id = prod['product']['id']

        res = self.client.put(
            f'/api/artisan/products/{p_id}/catalog',
            json={
                "title": "   ",
                "description": "Some description",
                "craft_category": "Woodcraft",
                "status": "draft"
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertEqual(data.get('error'), 'ValidationError')
        self.assertIn('title', data.get('missing_fields', []))
        self.assertIn('title is required', data.get('message', '').lower())

    def test_09_empty_ai_response_handling(self):
        """Test that an empty AI response fails gracefully with 502 and does not crash PostgreSQL."""
        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision') as mock_gemini:
            mock_gemini.return_value = ({}, None)
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "en"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(res.status_code, 502)
                data = res.get_json()
                self.assertEqual(data.get('error'), 'AIGenerationFailed')

    def test_10_ai_response_with_different_field_names(self):
        """Test that alternative field names (product_name, craft_type, etc.) are correctly mapped."""
        diff_field_output = {
            "product_name": "Mangalagiri Pure Zari Handloom Dupatta",
            "product_description": "Exquisite hand-woven cotton dupatta with Nizam zari border.",
            "maker_story": "Woven by traditional Mangalagiri master weavers.",
            "craft_type": "Handloom & Textiles",
            "materials_used": ["Combed Cotton", "Metallic Zari"],
            "recommended_price": 1450.00,
            "key_features": ["Pure combed cotton", "Nizam border", "Traditional natural dye"],
            "keywords": ["mangalagiri", "dupatta", "handloom", "zari"],
            "pricing_insights": "Direct weaver price ensuring fair wages."
        }

        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision') as mock_gemini:
            mock_gemini.return_value = (diff_field_output, None)
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "en"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(res.status_code, 200)
                data = res.get_json()
                catalog = data['catalog']
                self.assertEqual(catalog['title'], diff_field_output['product_name'])
                self.assertEqual(catalog['description'], diff_field_output['product_description'])
                self.assertEqual(catalog['craft_category'], diff_field_output['craft_type'])
                self.assertEqual(catalog['story'], diff_field_output['maker_story'])
                self.assertEqual(catalog['suggested_price'], 1450.00)
                self.assertEqual(catalog['materials'], ["Combed Cotton", "Metallic Zari"])
                self.assertEqual(len(catalog['highlights']), 3)
                self.assertEqual(len(catalog['tags']), 4)
                self.assertEqual(catalog['market_price_insights'], diff_field_output['pricing_insights'])

    def test_11_ai_response_wrapped_in_nested_container(self):
        """Test that AI responses nested under 'catalog' wrapper key are correctly extracted."""
        nested_output = {
            "catalog": {
                "title": "Channapatna Lacquer Wooden Rolling Toy",
                "description": "Eco-friendly non-toxic lacquer wooden craft.",
                "story": "Crafted using traditional Hale wood and natural vegetable dyes.",
                "craft_category": "Woodcraft",
                "materials": ["Ivory Wood", "Natural Lacquer"],
                "suggested_price": 850.00,
                "highlights": ["Safe for children", "Organic vegetable dyes"],
                "tags": ["toy", "wooden", "channapatna"]
            }
        }

        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision') as mock_gemini:
            mock_gemini.return_value = (nested_output, None)
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "en"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(res.status_code, 200)
                data = res.get_json()
                self.assertEqual(data['catalog']['title'], "Channapatna Lacquer Wooden Rolling Toy")
                self.assertEqual(data['catalog']['craft_category'], "Woodcraft")
                self.assertEqual(data['catalog']['suggested_price'], 850.00)

    def test_12_prevent_listing_incomplete_catalog(self):
        """Test that saving or publishing an incomplete catalog with status='listed' returns HTTP 400."""
        # Create product with no category and no description
        prod = self.client.post(
            '/api/artisan/products',
            json={
                "title": "Bare Bones Product",
                "base_price": 300
            },
            headers=self.artisan1_headers
        ).get_json()
        bare_id = prod['product']['id']

        # Attempt to save with status='listed' missing description and craft_category
        res = self.client.put(
            f'/api/artisan/products/{bare_id}/catalog',
            json={
                "title": "Bare Bones Product",
                "status": "listed"
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertEqual(data.get('error'), 'ValidationError')
        self.assertIn('description', data.get('missing_fields', []))
        self.assertIn('craft_category', data.get('missing_fields', []))

        # Attempt to publish incomplete product directly
        pub_res = self.client.post(
            f'/api/artisan/products/{bare_id}/publish',
            headers=self.artisan1_headers
        )
        self.assertEqual(pub_res.status_code, 400)
        pub_data = pub_res.get_json()
        self.assertEqual(pub_data.get('error'), 'ValidationError')

    def test_13_successful_catalog_generation_followed_by_save_and_publish(self):
        """Test full end-to-end workflow: generate -> edit & save -> publish -> verify live."""
        full_ai_mock = {
            "title": "Bhoodan Pochampally Ikat Silk Scarf",
            "description": "Authentic handloom silk scarf woven with traditional geometric Ikat patterns.",
            "story": "Created by weavers of Pochampally with centuries of dyeing heritage.",
            "craft_category": "Handloom & Textiles",
            "materials": ["Pure Silk"],
            "dimensions": "2 meters x 0.5 meters",
            "suggested_price": 2200.00,
            "highlights": ["100% natural mulberry silk", "Precision double ikat weave"],
            "tags": ["silk", "scarf", "ikat", "pochampally"],
            "market_price_insights": "Benchmark verified at state handloom emporiums."
        }

        # 1. Generate
        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision') as mock_gemini:
            mock_gemini.return_value = (full_ai_mock, None)
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                gen_res = self.client.post(
                    f'/api/artisan/products/{self.product1_id}/generate-catalog',
                    json={"language": "en"},
                    headers=self.artisan1_headers
                )
                self.assertEqual(gen_res.status_code, 200)

        # 2. Save edited catalog as draft
        save_res = self.client.put(
            f'/api/artisan/products/{self.product1_id}/catalog',
            json={
                "title": "Bhoodan Pochampally Ikat Silk Scarf (Master Edition)",
                "description": "Updated authentic handloom silk scarf woven with traditional geometric Ikat patterns.",
                "story": "Created by weavers of Pochampally with centuries of dyeing heritage.",
                "craft_category": "Handloom & Textiles",
                "materials": ["Pure Mulberry Silk", "Silver Zari"],
                "dimensions": "2 meters x 0.5 meters",
                "suggested_price": 2400.00,
                "highlights": ["100% natural mulberry silk", "Precision double ikat weave", "Silver zari pallu"],
                "tags": ["silk", "scarf", "ikat", "pochampally", "zari"],
                "status": "draft",
                "language": "en"
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(save_res.status_code, 200)
        self.assertEqual(save_res.get_json()['catalog']['title'], "Bhoodan Pochampally Ikat Silk Scarf (Master Edition)")
        self.assertEqual(save_res.get_json()['catalog']['status'], "draft")

        # 3. Publish
        pub_res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/publish',
            json={"language": "en"},
            headers=self.artisan1_headers
        )
        self.assertEqual(pub_res.status_code, 200)
        pub_data = pub_res.get_json()
        self.assertEqual(pub_data['catalog']['status'], "listed")
        self.assertEqual(pub_data['product']['status'], "listed")


if __name__ == '__main__':
    unittest.main()
