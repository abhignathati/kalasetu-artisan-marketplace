"""
Test suite for Milestone 13: Intelligent Buyer-Artisan Matching & Recommendation System.
Automated unit and integration tests using Python standard library unittest.
Connects directly to live PostgreSQL.
"""
import sys
import uuid
import unittest
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category, ProductCatalog
from app.models.order import Order
from app.models.recommendation import BuyerPreference, ProductInteraction, RecommendationFeedback
from app.services.recommendation_service import RecommendationService


class Milestone13RecommendationTests(unittest.TestCase):
    """Test suite for Milestone 13 Recommendation & Matching Engine."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # 1. Register Artisan 1 (Telangana, Handloom)
        suffix_1 = uuid.uuid4().hex[:8]
        cls.artisan1_email = f"rec_art1_{suffix_1}@crafts.org"
        phone_1 = f"98{int(suffix_1, 16) % 100000000:08d}"
        res_a1 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan1_email,
            "password": "Password123!",
            "full_name": "Laxmi Ikat Master",
            "role": "artisan",
            "phone_number": phone_1
        })
        reg_a1 = res_a1.get_json() or {}
        cls.artisan1_id = reg_a1['user']['id']
        cls.artisan1_token = reg_a1['access_token']
        cls.artisan1_headers = {"Authorization": f"Bearer {cls.artisan1_token}"}

        # 2. Register Artisan 2 (Rajasthan, Pottery)
        suffix_2 = uuid.uuid4().hex[:8]
        cls.artisan2_email = f"rec_art2_{suffix_2}@crafts.org"
        phone_2 = f"97{int(suffix_2, 16) % 100000000:08d}"
        res_a2 = cls.client.post('/api/auth/register', json={
            "email": cls.artisan2_email,
            "password": "Password123!",
            "full_name": "Mohan Blue Pottery",
            "role": "artisan",
            "phone_number": phone_2
        })
        reg_a2 = res_a2.get_json() or {}
        cls.artisan2_id = reg_a2['user']['id']
        cls.artisan2_token = reg_a2['access_token']
        cls.artisan2_headers = {"Authorization": f"Bearer {cls.artisan2_token}"}

        # 3. Register Buyer 1 (Prefers Handloom, Telangana, Budget 1000-3000)
        suffix_b1 = uuid.uuid4().hex[:8]
        cls.buyer1_email = f"rec_buyer1_{suffix_b1}@patron.org"
        phone_b1 = f"91{int(suffix_b1, 16) % 100000000:08d}"
        res_b1 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer1_email,
            "password": "BuyerPassword123!",
            "full_name": "Ananya Sharma",
            "role": "buyer",
            "phone_number": phone_b1
        })
        reg_b1 = res_b1.get_json() or {}
        cls.buyer1_id = reg_b1['user']['id']
        cls.buyer1_token = reg_b1['access_token']
        cls.buyer1_headers = {"Authorization": f"Bearer {cls.buyer1_token}"}

        # 4. Register Buyer 2 (for isolation testing)
        suffix_b2 = uuid.uuid4().hex[:8]
        cls.buyer2_email = f"rec_buyer2_{suffix_b2}@patron.org"
        phone_b2 = f"92{int(suffix_b2, 16) % 100000000:08d}"
        res_b2 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer2_email,
            "password": "BuyerPassword123!",
            "full_name": "Karthik Raja",
            "role": "buyer",
            "phone_number": phone_b2
        })
        reg_b2 = res_b2.get_json() or {}
        cls.buyer2_id = reg_b2['user']['id']
        cls.buyer2_token = reg_b2['access_token']
        cls.buyer2_headers = {"Authorization": f"Bearer {cls.buyer2_token}"}

        with cls.app.app_context():
            # Set up Artisan 1 Profile (Telangana, Handloom)
            prof1 = ArtisanProfile.query.filter_by(user_id=cls.artisan1_id).first()
            if not prof1:
                prof1 = ArtisanProfile(user_id=cls.artisan1_id)
                db.session.add(prof1)
            prof1.craft_category = "Handloom & Textiles"
            prof1.craft_type = "Pochampally Ikat"
            prof1.state = "Telangana"
            prof1.district = "Yadadri Bhuvanagiri"
            prof1.years_of_experience = 18
            prof1.bio = "Preserving heritage Pochampally silk tie-dye weaving."

            # Set up Artisan 2 Profile (Rajasthan, Pottery)
            prof2 = ArtisanProfile.query.filter_by(user_id=cls.artisan2_id).first()
            if not prof2:
                prof2 = ArtisanProfile(user_id=cls.artisan2_id)
                db.session.add(prof2)
            prof2.craft_category = "Pottery & Ceramics"
            prof2.craft_type = "Jaipur Blue Pottery"
            prof2.state = "Rajasthan"
            prof2.district = "Jaipur"
            prof2.years_of_experience = 12
            prof2.bio = "Traditional quartz-based decorative ceramic artwork."

            # Ensure categories exist
            cat_handloom = Category.query.filter_by(name="Handloom & Textiles").first()
            if not cat_handloom:
                cat_handloom = Category(name="Handloom & Textiles", description="Weaving")
                db.session.add(cat_handloom)
            cat_pottery = Category.query.filter_by(name="Pottery & Ceramics").first()
            if not cat_pottery:
                cat_pottery = Category(name="Pottery & Ceramics", description="Pottery")
                db.session.add(cat_pottery)
            db.session.commit()

            cls.cat_handloom_id = cat_handloom.id
            cls.cat_pottery_id = cat_pottery.id

            # Create test products
            # Prod 1: Matches Buyer 1 preferences (Handloom, Telangana, ₹1,800, in stock)
            prod1 = Product(
                artisan_id=cls.artisan1_id,
                category_id=cls.cat_handloom_id,
                title="Pochampally Double Ikat Silk Saree",
                base_price=1800.00,
                stock_quantity=8,
                status="cataloged",
                description_language="en",
                tags=["ikat", "silk", "handloom", "saree"]
            )
            # Prod 2: Artisan 2 product (Pottery, Rajasthan, ₹4,500, in stock)
            prod2 = Product(
                artisan_id=cls.artisan2_id,
                category_id=cls.cat_pottery_id,
                title="Jaipur Blue Pottery Decorative Vase",
                base_price=4500.00,
                stock_quantity=3,
                status="cataloged",
                description_language="en",
                tags=["pottery", "ceramic", "jaipur"]
            )
            # Prod 3: Out of stock product for stock filter testing
            prod3 = Product(
                artisan_id=cls.artisan1_id,
                category_id=cls.cat_handloom_id,
                title="Pochampally Cotton Stole (Sold Out)",
                base_price=650.00,
                stock_quantity=0,
                status="cataloged",
                description_language="en",
                tags=["ikat", "cotton"]
            )
            db.session.add_all([prod1, prod2, prod3])
            db.session.commit()

            cls.prod1_id = str(prod1.id)
            cls.prod2_id = str(prod2.id)
            cls.prod3_id = str(prod3.id)

    @classmethod
    def tearDownClass(cls):
        """Clean up test users, products, preferences, and interactions to prevent database pollution."""
        with cls.app.app_context():
            user_ids = [
                getattr(cls, 'artisan1_id', None),
                getattr(cls, 'artisan2_id', None),
                getattr(cls, 'buyer1_id', None),
                getattr(cls, 'buyer2_id', None)
            ]
            user_ids = [uid for uid in user_ids if uid]
            if user_ids:
                RecommendationFeedback.query.filter(
                    (RecommendationFeedback.buyer_id.in_(user_ids)) | (RecommendationFeedback.artisan_id.in_(user_ids))
                ).delete(synchronize_session=False)
                ProductInteraction.query.filter(ProductInteraction.user_id.in_(user_ids)).delete(synchronize_session=False)
                BuyerPreference.query.filter(BuyerPreference.buyer_id.in_(user_ids)).delete(synchronize_session=False)
                ProductCatalog.query.filter(ProductCatalog.artisan_id.in_(user_ids)).delete(synchronize_session=False)
                Product.query.filter(Product.artisan_id.in_(user_ids)).delete(synchronize_session=False)
                ArtisanProfile.query.filter(ArtisanProfile.user_id.in_(user_ids)).delete(synchronize_session=False)
                User.query.filter(User.id.in_(user_ids)).delete(synchronize_session=False)
                db.session.commit()

    def test_01_set_and_get_buyer_preferences(self):
        """Buyer can save and retrieve explicit craft, region, budget, and language preferences."""
        payload = {
            "preferred_categories": ["Handloom & Textiles"],
            "preferred_craft_types": ["Pochampally Ikat", "Silk Weaving"],
            "preferred_states": ["Telangana", "Andhra Pradesh"],
            "preferred_languages": ["en", "te"],
            "min_price": 1000.00,
            "max_price": 3000.00
        }
        res_put = self.client.put('/api/buyer/preferences', headers=self.buyer1_headers, json=payload)
        self.assertEqual(res_put.status_code, 200)
        data_put = res_put.get_json()
        self.assertEqual(data_put['status'], 'success')
        self.assertEqual(data_put['preferences']['preferred_categories'], ["Handloom & Textiles"])
        self.assertEqual(float(data_put['preferences']['min_price']), 1000.00)
        self.assertEqual(float(data_put['preferences']['max_price']), 3000.00)

        # Retrieve preferences via GET
        res_get = self.client.get('/api/buyer/preferences', headers=self.buyer1_headers)
        self.assertEqual(res_get.status_code, 200)
        data_get = res_get.get_json()
        self.assertEqual(data_get['preferences']['preferred_states'], ["Telangana", "Andhra Pradesh"])

    def test_02_product_recommendations_ranking_and_relevance(self):
        """Product recommendations rank matching category, location, and price items highest."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        recs = data['recommendations']
        self.assertGreater(len(recs), 0)

        # Prod 1 (Handloom, Telangana, ₹1800) matches buyer preferences and receives high match score
        prod1_rec = next((r for r in recs if r['product']['id'] == self.prod1_id), None)
        self.assertIsNotNone(prod1_rec)
        self.assertGreaterEqual(prod1_rec['match_score'], 80)

        # Direct comparative evaluation: Prod 1 vs Prod 2
        with self.app.app_context():
            p1 = db.session.get(Product, self.prod1_id)
            p2 = db.session.get(Product, self.prod2_id)
            buyer_profile = RecommendationService.get_buyer_profile(self.buyer1_id)
            score1, _, _ = RecommendationService.score_product(p1, buyer_profile)
            score2, _, _ = RecommendationService.score_product(p2, buyer_profile)
            self.assertGreater(score1, score2)

    def test_03_category_matching_score_component(self):
        """Exact category match awards full 30 points in the scoring breakdown."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        recs = res.get_json()['recommendations']
        prod1_rec = next(r for r in recs if r['product']['id'] == self.prod1_id)
        # Category matches Handloom & Textiles
        self.assertEqual(prod1_rec['score_breakdown']['category_match'], 30)
        self.assertTrue(any("interest in Handloom" in reason for reason in prod1_rec['match_reasons']))

    def test_04_location_matching_score_component(self):
        """Artisan location in Telangana awards full 15 points for Buyer 1's preference."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        prod1_rec = next(r for r in recs if r['product']['id'] == self.prod1_id)
        self.assertEqual(prod1_rec['score_breakdown']['location_relevance'], 15)
        self.assertTrue(any("Telangana" in reason for reason in prod1_rec['match_reasons']))

    def test_05_price_matching_score_component(self):
        """Product priced at ₹1,800 fits within Buyer 1's budget (1000-3000), earning 15 points."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        prod1_rec = next(r for r in recs if r['product']['id'] == self.prod1_id)
        self.assertEqual(prod1_rec['score_breakdown']['price_preference'], 15)
        self.assertTrue(any("budget" in reason.lower() for reason in prod1_rec['match_reasons']))

    def test_06_product_preference_matching_component(self):
        """Matching tags/craft style awards product preference points."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        prod1_rec = next(r for r in recs if r['product']['id'] == self.prod1_id)
        self.assertGreater(prod1_rec['score_breakdown']['product_preference'], 0)

    def test_07_language_preference_matching_component(self):
        """Matching English description language awards language points."""
        res = self.client.get('/api/recommendations/products?per_page=50', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        prod1_rec = next(r for r in recs if r['product']['id'] == self.prod1_id)
        self.assertEqual(prod1_rec['score_breakdown']['language_preference'], 5)

    def test_08_match_score_calculation_and_normalization(self):
        """Total match score is the sum of components and strictly normalized to 0-100."""
        res = self.client.get('/api/recommendations/products', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        for r in recs:
            breakdown_sum = sum(r['score_breakdown'].values())
            self.assertEqual(r['match_score'], min(100, max(0, breakdown_sum)))
            self.assertGreaterEqual(r['match_score'], 0)
            self.assertLessEqual(r['match_score'], 100)

    def test_09_match_explanation_generation(self):
        """Every recommendation returns human-readable explanation reasons."""
        res = self.client.get('/api/recommendations/products', headers=self.buyer1_headers)
        recs = res.get_json()['recommendations']
        for r in recs:
            self.assertIsInstance(r['match_reasons'], list)
            self.assertGreater(len(r['match_reasons']), 0)
            for reason in r['match_reasons']:
                self.assertIsInstance(reason, str)
                self.assertGreater(len(reason), 3)

    def test_10_stock_availability_filter(self):
        """Query parameter in_stock=true filters out items with stock_quantity <= 0."""
        res_all = self.client.get('/api/recommendations/products?in_stock=false', headers=self.buyer1_headers)
        all_ids = [r['product']['id'] for r in res_all.get_json()['recommendations']]

        res_stock = self.client.get('/api/recommendations/products?in_stock=true', headers=self.buyer1_headers)
        self.assertEqual(res_stock.status_code, 200)
        stock_recs = res_stock.get_json()['recommendations']
        stock_ids = [r['product']['id'] for r in stock_recs]

        # Sold-out item (prod 3) must NOT be in stock-filtered results
        self.assertNotIn(self.prod3_id, stock_ids)

    def test_11_artisan_recommendations_ranking(self):
        """Artisan recommendations rank master artisans matching buyer preferences highest."""
        res = self.client.get('/api/recommendations/artisans?craft_category=Handloom', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        artisans = data['artisans']
        self.assertGreater(len(artisans), 0)

        # Artisan 1 (Handloom, Telangana) must score high on category and location
        art1 = next((a for a in artisans if a['artisan']['id'] == self.artisan1_id), None)
        self.assertIsNotNone(art1)
        self.assertEqual(art1['score_breakdown']['category_match'], 30)
        self.assertEqual(art1['score_breakdown']['location_relevance'], 15)

        # Direct comparative evaluation: Artisan 1 vs Artisan 2
        with self.app.app_context():
            a1 = db.session.get(User, self.artisan1_id)
            a2 = db.session.get(User, self.artisan2_id)
            buyer_profile = RecommendationService.get_buyer_profile(self.buyer1_id)
            score1, _, _ = RecommendationService.score_artisan(a1, buyer_profile)
            score2, _, _ = RecommendationService.score_artisan(a2, buyer_profile)
            self.assertGreater(score1, score2)

    def test_12_artisan_matching_search_endpoint(self):
        """GET /api/matching/artisans supports faceted search by craft, state, and availability."""
        # Filter by craft_category=Pottery
        res = self.client.get('/api/matching/artisans?craft_category=Pottery')
        self.assertEqual(res.status_code, 200)
        artisans = res.get_json()['artisans']
        self.assertTrue(all("Pottery" in a['artisan']['craft_category'] for a in artisans))

    def test_13_buyer_data_isolation(self):
        """Preferences of Buyer 1 do not leak to Buyer 2."""
        # Buyer 2 has empty preferences
        res = self.client.get('/api/buyer/preferences', headers=self.buyer2_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['preferences']['preferred_categories'], [])
        self.assertIsNone(data['preferences']['min_price'])

    def test_14_cannot_recommend_buyers_own_product(self):
        """If an artisan calls recommendations, their own craft listings are excluded."""
        res = self.client.get('/api/recommendations/products', headers=self.artisan1_headers)
        self.assertEqual(res.status_code, 200)
        recs = res.get_json()['recommendations']
        artisan1_prod_ids = [self.prod1_id, self.prod3_id]
        rec_ids = [r['product']['id'] for r in recs]
        for pid in artisan1_prod_ids:
            self.assertNotIn(pid, rec_ids)

    def test_15_recommendation_feedback_persistence(self):
        """Buyer can record feedback ('favourite', 'dismissed', 'relevant', 'not_relevant')."""
        # Save as favourite
        res = self.client.post('/api/recommendations/feedback', headers=self.buyer1_headers, json={
            "product_id": self.prod2_id,
            "feedback_type": "favourite"
        })
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')

        # Retrieve saved favourites
        res_fav = self.client.get('/api/recommendations/favourites', headers=self.buyer1_headers)
        self.assertEqual(res_fav.status_code, 200)
        favs = res_fav.get_json()['favourites']
        self.assertTrue(any(p['id'] == self.prod2_id for p in favs))

    def test_16_duplicate_feedback_handling(self):
        """Submitting feedback for the same item updates cleanly without duplicate key crash."""
        res1 = self.client.post('/api/recommendations/feedback', headers=self.buyer1_headers, json={
            "product_id": self.prod1_id,
            "feedback_type": "relevant",
            "notes": "Initial interest"
        })
        self.assertEqual(res1.status_code, 201)

        # Submit again with updated notes
        res2 = self.client.post('/api/recommendations/feedback', headers=self.buyer1_headers, json={
            "product_id": self.prod1_id,
            "feedback_type": "relevant",
            "notes": "Confirmed high interest"
        })
        self.assertEqual(res2.status_code, 201)

    def test_17_dismissed_product_excluded_from_future_recommendations(self):
        """Products dismissed by the buyer are strictly excluded from subsequent recommendations."""
        # Buyer 1 dismisses prod 2
        res_dismiss = self.client.post('/api/recommendations/feedback', headers=self.buyer1_headers, json={
            "product_id": self.prod2_id,
            "feedback_type": "dismissed"
        })
        self.assertEqual(res_dismiss.status_code, 201)

        # In subsequent recommendation query, prod 2 must be absent
        res_recs = self.client.get('/api/recommendations/products', headers=self.buyer1_headers)
        rec_ids = [r['product']['id'] for r in res_recs.get_json()['recommendations']]
        self.assertNotIn(self.prod2_id, rec_ids)

    def test_18_interaction_tracking_endpoint(self):
        """User interactions (views) are recorded and persisted for behavioral learning."""
        res = self.client.post(f'/api/products/{self.prod1_id}/interaction', headers=self.buyer1_headers, json={
            "interaction_type": "view",
            "metadata": {"source": "search_result"}
        })
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['interaction']['product_id'], self.prod1_id)

    def test_19_pagination_and_query_validation(self):
        """Recommendations support page, per_page, and handles invalid parameter types safely."""
        # Valid pagination
        res = self.client.get('/api/recommendations/products?page=1&per_page=1')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertLessEqual(len(data['recommendations']), 1)
        self.assertEqual(data['pagination']['page'], 1)
        self.assertEqual(data['pagination']['per_page'], 1)

        # Invalid numeric strings should not cause 500
        res_bad = self.client.get('/api/recommendations/products?page=invalid&per_page=-5&min_price=abc')
        self.assertEqual(res_bad.status_code, 200)

    def test_20_unauthenticated_request_handling(self):
        """Protected endpoints require JWT; public discovery endpoints support guest patrons."""
        # Feedback without token -> 401
        res_auth_fail = self.client.post('/api/recommendations/feedback', json={"product_id": self.prod1_id, "feedback_type": "favourite"})
        self.assertEqual(res_auth_fail.status_code, 401)

        # Preferences without token -> 401
        res_pref_fail = self.client.get('/api/buyer/preferences')
        self.assertEqual(res_pref_fail.status_code, 401)

        # Public guest discovery works without token
        res_guest = self.client.get('/api/recommendations/products')
        self.assertEqual(res_guest.status_code, 200)
        self.assertIn('recommendations', res_guest.get_json())


if __name__ == '__main__':
    unittest.main()
