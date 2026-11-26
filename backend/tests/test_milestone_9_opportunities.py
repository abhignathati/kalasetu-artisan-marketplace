"""
Test suite for Milestone 9: Market Opportunities & Insights.
Comprehensive automated unit and integration tests using Python unittest.
Connects to live PostgreSQL database.
"""
import sys
import uuid
import unittest
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category
from app.models.market_opportunity import MarketOpportunity, ProductMarketAnalysis, SavedArtisanOpportunity


class Milestone9MarketOpportunitiesTests(unittest.TestCase):
    """Test suite for Milestone 9 Market Opportunities & Insights."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # Register Artisan 1 (Telangana handloom artisan)
        suffix1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"opp_artisan1_{suffix1}@crafts.org"
        reg1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Sita Devi",
            "role": "artisan",
            "state": "Telangana"
        }).get_json()
        cls.artisan1_token = reg1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}
        cls.artisan1_id = reg1['user']['id']

        # Update Artisan 1 Profile to have Telangana state
        with cls.app.app_context():
            u1 = db.session.get(User, cls.artisan1_id)
            if u1 and u1.artisan_profile:
                u1.artisan_profile.state = "Telangana"
                u1.artisan_profile.district = "Yadadri Bhuvanagiri"
                u1.artisan_profile.village_or_town = "Pochampally"
                db.session.commit()

        # Register Artisan 2 (for multi-tenant isolation tests)
        suffix2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"opp_artisan2_{suffix2}@crafts.org"
        reg2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Gopal Potter",
            "role": "artisan",
            "state": "Rajasthan"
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
                title="Authentic Pochampally Ikat Silk Saree",
                materials=["Pure Mulberry Silk", "Natural Zari"],
                base_price=4500.0,
                suggested_market_price=4800.0,
                description="Traditional double ikat handloom woven saree from Pochampally weavers cooperative."
            )
            db.session.add(cls.product1)
            db.session.commit()
            cls.product1_id = str(cls.product1.id)

    def test_01_get_market_opportunities_directory(self):
        """GET /api/artisan/market-opportunities returns active verified opportunities with counts."""
        res = self.client.get('/api/artisan/market-opportunities', headers=self.artisan1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('opportunities', data)
        self.assertIn('summary', data)
        self.assertGreater(data['summary']['total_opportunities'], 0)
        self.assertGreater(data['summary']['regional_opportunities'], 0)
        self.assertGreater(data['summary']['online_opportunities'], 0)

        # Verify ground truth fields on first opportunity
        opp = data['opportunities'][0]
        self.assertIn('title', opp)
        self.assertIn('location', opp)
        self.assertIn('organizer_or_source', opp)
        self.assertIn('evidence_notes', opp)
        self.assertTrue(opp['is_verified'])

    def test_02_analyze_product_market_opportunities(self):
        """POST /api/artisan/products/<id>/market-opportunities/analyze matches opportunities, segments & insights."""
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/market-opportunities/analyze',
            headers=self.artisan1_headers,
            json={'language': 'en'}
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('analysis', data)
        self.assertIn('opportunities', data)
        self.assertIn('customer_segments', data)
        self.assertIn('insights', data)

        # Verify opportunities matched for Handloom product
        matched_titles = [o['title'] for o in data['opportunities']]
        # Should include relevant Handloom opportunities (e.g. Shilparamam, GoCoop, Dastkar, Surajkund)
        self.assertTrue(any('GoCoop' in t or 'Shilparamam' in t or 'Dastkar' in t for t in matched_titles))

        # Verify customer segments
        segments = data['customer_segments']
        self.assertGreater(len(segments), 0)
        seg_names = [s['segment_name'] for s in segments]
        self.assertTrue(any('Festive' in s or 'Sustainable' in s or 'Heritage' in s for s in seg_names))
        # Ensure labeled as AI recommendation
        self.assertTrue(segments[0]['is_ai_recommendation'])

        # Verify confidence level
        self.assertIn(data['analysis']['confidence_level'], ('high', 'medium', 'low'))

    def test_03_get_product_market_opportunities_cached_or_auto(self):
        """GET /api/artisan/products/<id>/market-opportunities retrieves existing analysis."""
        res = self.client.get(
            f'/api/artisan/products/{self.product1_id}/market-opportunities?lang=en',
            headers=self.artisan1_headers
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['product']['id'], self.product1_id)
        self.assertIn('opportunities', data)
        self.assertIn('customer_segments', data)

    def test_04_save_and_unsave_market_opportunity(self):
        """POST and DELETE /api/artisan/market-opportunities/<id>/save bookmarks and unbookmarks."""
        # Find an opportunity
        dir_res = self.client.get('/api/artisan/market-opportunities', headers=self.artisan1_headers)
        opp_id = dir_res.get_json()['opportunities'][0]['id']

        # 1. Save opportunity
        save_res = self.client.post(
            f'/api/artisan/market-opportunities/{opp_id}/save',
            headers=self.artisan1_headers,
            json={'notes': 'Plan to submit handloom stall application for next month.'}
        )
        self.assertIn(save_res.status_code, (200, 201))
        save_data = save_res.get_json()
        self.assertEqual(save_data['status'], 'success')

        # 2. Verify it shows as saved in directory with filter saved_only=true
        saved_list = self.client.get(
            '/api/artisan/market-opportunities?saved_only=true',
            headers=self.artisan1_headers
        ).get_json()
        saved_ids = [o['id'] for o in saved_list['opportunities']]
        self.assertIn(opp_id, saved_ids)

        # 3. Idempotent re-save does not create duplicate
        save_res2 = self.client.post(
            f'/api/artisan/market-opportunities/{opp_id}/save',
            headers=self.artisan1_headers,
            json={'notes': 'Updated notes.'}
        )
        self.assertEqual(save_res2.status_code, 200)

        # 4. Unsave opportunity
        del_res = self.client.delete(
            f'/api/artisan/market-opportunities/{opp_id}/save',
            headers=self.artisan1_headers
        )
        self.assertEqual(del_res.status_code, 200)

        # 5. Verify no longer in saved list
        saved_list_after = self.client.get(
            '/api/artisan/market-opportunities?saved_only=true',
            headers=self.artisan1_headers
        ).get_json()
        saved_ids_after = [o['id'] for o in saved_list_after['opportunities']]
        self.assertNotIn(opp_id, saved_ids_after)

    def test_05_update_saved_opportunity_status(self):
        """PATCH /api/artisan/market-opportunities/<id>/status updates tracked stage."""
        dir_res = self.client.get('/api/artisan/market-opportunities', headers=self.artisan1_headers)
        opp_id = dir_res.get_json()['opportunities'][0]['id']

        # Update status to 'explored'
        patch_res = self.client.patch(
            f'/api/artisan/market-opportunities/{opp_id}/status',
            headers=self.artisan1_headers,
            json={'status': 'explored'}
        )
        self.assertEqual(patch_res.status_code, 200)
        data = patch_res.get_json()
        self.assertEqual(data['saved']['status'], 'explored')

        # Clean up
        self.client.delete(f'/api/artisan/market-opportunities/{opp_id}/save', headers=self.artisan1_headers)

    def test_06_invalid_status_rejection(self):
        """Reject invalid status values with 400 Bad Request."""
        dir_res = self.client.get('/api/artisan/market-opportunities', headers=self.artisan1_headers)
        opp_id = dir_res.get_json()['opportunities'][0]['id']

        res = self.client.patch(
            f'/api/artisan/market-opportunities/{opp_id}/status',
            headers=self.artisan1_headers,
            json={'status': 'invalid_status_random'}
        )
        self.assertEqual(res.status_code, 400)

    def test_07_unauthenticated_requests_rejected(self):
        """Requests without JWT Bearer token return 401 Unauthorized."""
        res1 = self.client.get('/api/artisan/market-opportunities')
        self.assertEqual(res1.status_code, 401)

        res2 = self.client.get(f'/api/artisan/products/{self.product1_id}/market-opportunities')
        self.assertEqual(res2.status_code, 401)

        res3 = self.client.get('/api/artisan/market-insights')
        self.assertEqual(res3.status_code, 401)

    def test_08_artisan_ownership_isolation(self):
        """Artisan 2 cannot analyze or access market opportunities for Artisan 1's product."""
        # Artisan 2 attempts to analyze Artisan 1's product
        res = self.client.post(
            f'/api/artisan/products/{self.product1_id}/market-opportunities/analyze',
            headers=self.artisan2_headers,
            json={'language': 'en'}
        )
        self.assertEqual(res.status_code, 403)

        # Artisan 2 attempts to get Artisan 1's product opportunities
        res2 = self.client.get(
            f'/api/artisan/products/{self.product1_id}/market-opportunities',
            headers=self.artisan2_headers
        )
        self.assertEqual(res2.status_code, 403)

    def test_09_multilingual_ai_recommendations(self):
        """AI recommendations properly generate in Telugu and Hindi."""
        # 1. Telugu
        res_te = self.client.post(
            f'/api/artisan/products/{self.product1_id}/market-opportunities/analyze',
            headers=self.artisan1_headers,
            json={'language': 'te'}
        )
        self.assertEqual(res_te.status_code, 200)
        te_data = res_te.get_json()
        te_text = te_data['analysis']['ai_recommendations']
        self.assertEqual(te_data['analysis']['ai_recommendations_language'], 'te')
        # Check presence of Telugu characters
        self.assertTrue(any('\u0C00' <= char <= '\u0C7F' for char in te_text))

        # 2. Hindi
        res_hi = self.client.post(
            f'/api/artisan/products/{self.product1_id}/market-opportunities/analyze',
            headers=self.artisan1_headers,
            json={'language': 'hi'}
        )
        self.assertEqual(res_hi.status_code, 200)
        hi_data = res_hi.get_json()
        hi_text = hi_data['analysis']['ai_recommendations']
        self.assertEqual(hi_data['analysis']['ai_recommendations_language'], 'hi')
        # Check presence of Hindi/Devanagari characters
        self.assertTrue(any('\u0900' <= char <= '\u097F' for char in hi_text))

    def test_10_portfolio_market_insights(self):
        """GET /api/artisan/market-insights returns portfolio-wide demand indicators and seasonal calendar."""
        res = self.client.get('/api/artisan/market-insights?lang=en', headers=self.artisan1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('summary', data)
        self.assertIn('opportunities', data)
        self.assertIn('customer_segments', data)
        self.assertIn('seasonal_calendar', data)
        self.assertIn('regional_synergy', data)
        self.assertGreater(data['summary']['total_products'], 0)


if __name__ == '__main__':
    unittest.main()
