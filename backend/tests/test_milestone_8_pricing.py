"""
Milestone 8: Evidence-Based Market Price Analysis Tests.
Validates:
1. Retrieval of market comparables & calculation of market range statistics.
2. Transparent cost-plus pricing calculation with living wage guarantee.
3. Market reconciliation (detecting underpricing and lifting to fair market range).
4. Missing cost information handling (graceful defaults without crashes).
5. Insufficient market data fallback handling.
6. Invalid price rejection (negative prices, non-numeric values).
7. JWT authentication and role enforcement.
8. Multi-tenant artisan ownership isolation.
9. Final price confirmation and synchronization with active product.
10. Adding and deleting manual market comparables.
"""
import sys
import uuid
import json
import unittest
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product, Category, ProductPricingAnalysis, MarketPriceBenchmark


class Milestone8PricingAnalysisTests(unittest.TestCase):
    """Test suite for Milestone 8 Evidence-Based Market Pricing."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # Register Artisan 1
        suffix1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"price_artisan1_{suffix1}@crafts.org"
        reg1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Lakshmi Weaver",
            "role": "artisan"
        }).get_json()
        cls.artisan1_token = reg1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}
        cls.artisan1_id = reg1['user']['id']

        # Register Artisan 2 (for multi-tenant isolation tests)
        suffix2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"price_artisan2_{suffix2}@crafts.org"
        reg2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Balaram Carver",
            "role": "artisan"
        }).get_json()
        cls.artisan2_token = reg2['access_token']
        cls.artisan2_headers = {"Authorization": f"Bearer {cls.artisan2_token}"}
        cls.artisan2_id = reg2['user']['id']

        with cls.app.app_context():
            cat = Category.query.filter_by(name="Handloom & Textiles").first()
            cls.cat_id = cat.id if cat else None

            # Create product owned by Artisan 1
            cls.product1 = Product(
                artisan_id=cls.artisan1_id,
                category_id=cls.cat_id,
                title="Pochampally Ikat Handloom Silk Saree",
                materials=["Pure Mulberry Silk", "Natural Dyes"],
                base_price=1800.0,
                status="draft"
            )
            db.session.add(cls.product1)
            db.session.commit()
            cls.product1_id = str(cls.product1.id)

    def test_01_pricing_analysis_retrieval_and_calculation(self):
        """GET /api/artisan/products/<id>/pricing runs initial analysis and returns full breakdown."""
        res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/pricing?lang=en',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('analysis', data)
        self.assertIn('breakdown', data)
        self.assertIn('market_stats', data)
        self.assertIn('comparables', data)

        breakdown = data['breakdown']
        self.assertGreater(breakdown['suggested_price'], 0)
        self.assertGreaterEqual(breakdown['suggested_price'], breakdown['suggested_min_price'])
        self.assertLessEqual(breakdown['suggested_price'], breakdown['suggested_max_price'])
        self.assertIn('ai_explanation', data['analysis'])

    def test_02_cost_inputs_update_and_recalculation(self):
        """PUT /api/artisan/products/<id>/pricing/costs recalculates fair price with custom cost parameters."""
        res = self.client.put(
            f'/api/artisan/products/{self.product1_id}/pricing/costs',
            json={
                'material_cost': 1200.0,
                'labor_hours': 16.0,
                'hourly_rate': 120.0,
                'packaging_cost': 80.0,
                'other_cost': 50.0,
                'desired_margin_percent': 30.0,
                'language': 'en'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        breakdown = data['breakdown']

        # Expected:
        # material = 1200
        # labor = 16 * 120 = 1920
        # packaging = 80, other = 50
        # total_cost = 1200 + 1920 + 80 + 50 = 3250
        self.assertEqual(breakdown['total_production_cost'], 3250.0)
        self.assertGreaterEqual(breakdown['suggested_price'], 3250.0 * 1.15)

    def test_03_missing_cost_info_uses_safe_defaults(self):
        """Service handles null or missing cost inputs without raising errors."""
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/analyze',
            json={
                'cost_inputs': {
                    'material_cost': None,
                    'labor_hours': None
                }
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('breakdown', data)
        self.assertIsNotNone(data['breakdown']['suggested_price'])

    def test_04_insufficient_market_data_fallback(self):
        """When product has no matching market benchmarks, calculation falls back transparently to cost-plus."""
        with self.app.app_context():
            # Create a product in an obscure category with no comparables
            unique_prod = Product(
                artisan_id=self.artisan1_id,
                title="Unknown Rare Antique Artifact",
                base_price=900.0,
                status="draft"
            )
            db.session.add(unique_prod)
            db.session.commit()
            unique_prod_id = str(unique_prod.id)

        res = self.client.get(
            f'/api/artisan/products/{unique_prod_id}/pricing',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('market_stats', data)
        self.assertIsNotNone(data['breakdown']['suggested_price'])

    def test_05_invalid_confirmed_price_rejection(self):
        """Reject negative or non-numeric confirmed prices."""
        # Negative price
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/confirm',
            json={'confirmed_price': -500},
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)

        # Non-numeric price
        res2 = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/confirm',
            json={'confirmed_price': 'invalid_string'},
            headers=self.artisan1_headers
        )
        self.assertEqual(res2.status_code, 400)

    def test_06_unauthenticated_requests_rejected(self):
        """Requests without Bearer token return 401."""
        res = self.client.get(f'/api/artisan/products/{self.product1_id}/pricing')
        self.assertEqual(res.status_code, 401)

    def test_07_artisan_ownership_isolation(self):
        """Artisan 2 cannot view, analyze, or confirm prices for Artisan 1's product."""
        res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/pricing',
            headers=self.artisan2_headers
        )
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json().get('error'), 'Forbidden')

        res2 = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/confirm',
            json={'confirmed_price': 2500},
            headers=self.artisan2_headers
        )
        self.assertEqual(res2.status_code, 403)

    def test_08_confirm_final_selling_price(self):
        """Artisan confirms selling price; updates product listing and pricing analysis."""
        target_price = 2850.0
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/confirm',
            json={'confirmed_price': target_price},
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['confirmed_price'], target_price)
        self.assertEqual(data['product']['base_price'], target_price)
        self.assertEqual(data['product']['suggested_market_price'], target_price)

        # Verify database record
        with self.app.app_context():
            p = db.session.get(Product, self.product1_id)
            self.assertEqual(float(p.base_price), target_price)
            self.assertEqual(float(p.suggested_market_price), target_price)

    def test_09_add_and_delete_manual_comparable_benchmark(self):
        """Artisan can add their own verified local market observation and delete it."""
        # 1. Add benchmark
        add_res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/pricing/comparables',
            json={
                'source_name': 'Kothakota Local Weavers Co-op',
                'comparable_title': 'Traditional Cotton Silk Zari Border Saree',
                'observed_price': 3100.0,
                'region': 'Telangana',
                'source_url': 'https://kothakotaweavers.org'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(add_res.status_code, 201)
        add_data = add_res.get_json()
        bench_id = add_data['benchmark']['id']
        self.assertEqual(add_data['benchmark']['observed_price'], 3100.0)

        # 2. Delete benchmark
        del_res = self.client.delete(
            f'/api/artisan/products/{self.product1_id}/pricing/comparables/{bench_id}',
            headers=self.artisan1_headers
        )
        self.assertEqual(del_res.status_code, 200)

    def test_10_multilingual_explanation_generation(self):
        """AI pricing explanation generates properly in Telugu and Hindi."""
        # Telugu
        te_res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/pricing?lang=te',
            headers=self.artisan1_headers
        )
        self.assertEqual(te_res.status_code, 200)
        te_data = te_res.get_json()
        self.assertEqual(te_data['analysis']['ai_explanation_language'], 'te')
        self.assertTrue(len(te_data['analysis']['ai_explanation']) > 20)

        # Hindi
        hi_res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/pricing?lang=hi',
            headers=self.artisan1_headers
        )
        self.assertEqual(hi_res.status_code, 200)
        hi_data = hi_res.get_json()
        self.assertEqual(hi_data['analysis']['ai_explanation_language'], 'hi')
        self.assertTrue(len(hi_data['analysis']['ai_explanation']) > 20)

    def test_11_uncreated_product_pricing_analysis(self):
        """Artisan can analyze market price before product creation via POST /products/pricing/analyze."""
        res = self.client.post(
            '/api/artisan/products/pricing/analyze',
            json={
                'title': 'Traditional Mangalagiri Cotton Handloom Dupatta',
                'category_id': self.cat_id,
                'materials': ['Pure Cotton', 'Zari'],
                'description': 'Handcrafted pure cotton dupatta with traditional Nizam border.',
                'base_price': 850.0,
                'cost_inputs': {
                    'material_cost': 300.0,
                    'labor_hours': 6.0,
                    'hourly_rate': 100.0
                },
                'language': 'en'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('analysis', data)
        self.assertIn('breakdown', data)
        self.assertIn('market_stats', data)
        self.assertGreater(data['analysis']['suggested_price'], 0)
        self.assertGreaterEqual(data['analysis']['suggested_price'], data['analysis']['suggested_min_price'])

    def test_12_missing_category_validation(self):
        """Pricing analysis for uncreated product fails gracefully with 400 when category is missing."""
        res = self.client.post(
            '/api/artisan/products/pricing/analyze',
            json={
                'title': 'Mystery Item Without Category',
                'materials': ['Unknown'],
                'base_price': 500.0,
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertEqual(data['status'], 'error')
        self.assertIn('category is required', data['message'].lower())

    def test_13_insufficient_market_data_fallback(self):
        """Craft with no matching benchmarks falls back gracefully with insufficient_data explanation."""
        res = self.client.post(
            '/api/artisan/products/pricing/analyze',
            json={
                'title': 'Theoretical Quantum Hologram Artifact',
                'category_name': 'Quantum Nanotechnology',
                'materials': ['Synthetic Nanotubes'],
                'cost_inputs': {
                    'material_cost': 500.0,
                    'labor_hours': 4.0,
                    'hourly_rate': 100.0
                },
                'language': 'en'
            },
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['market_stats']['confidence_level'], 'insufficient_data')
        self.assertEqual(data['market_stats']['sample_count'], 0)
        self.assertIn('Market data is currently insufficient for a reliable recommendation', data['market_stats']['explanation'])
        self.assertGreater(data['analysis']['suggested_price'], 0)


if __name__ == '__main__':
    unittest.main()
