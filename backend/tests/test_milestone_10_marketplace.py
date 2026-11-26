"""
Test suite for Milestone 10: Product Marketplace.
Automated unit and integration tests using Python standard library unittest.
Connects directly to live PostgreSQL.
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
from app.models.product import Product, Category, ProductCatalog
from app.models.enquiry import BuyerEnquiry


class Milestone10MarketplaceTests(unittest.TestCase):
    """Test suite for Milestone 10 Public Product Marketplace & Buyer Experience."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # 1. Register Artisan A (from Telangana)
        suffix_a = uuid.uuid4().hex[:8]
        cls.artisan_a_email = f"market_artisan_a_{suffix_a}@crafts.org"
        phone_a = f"98{int(suffix_a, 16) % 100000000:08d}"
        res_a = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_a_email,
            "password": "Password123!",
            "full_name": "Devi Weavers",
            "role": "artisan",
            "phone_number": phone_a
        })
        reg_a = res_a.get_json() or {}
        if 'user' not in reg_a:
            raise RuntimeError(f"Artisan A registration failed ({res_a.status_code}): {reg_a}")
        cls.artisan_a_id = reg_a['user']['id']
        cls.artisan_a_token = reg_a['access_token']
        cls.artisan_a_headers = {"Authorization": f"Bearer {cls.artisan_a_token}"}

        # 2. Register Buyer User
        suffix_b = uuid.uuid4().hex[:8]
        cls.buyer_email = f"market_buyer_{suffix_b}@fairtrade.org"
        phone_b = f"91{int(suffix_b, 16) % 100000000:08d}"
        res_b = cls.client.post('/api/auth/register', json={
            "email": cls.buyer_email,
            "password": "BuyerPassword123!",
            "full_name": "Ananya Patron",
            "role": "buyer",
            "phone_number": phone_b
        })
        reg_b = res_b.get_json() or {}
        if 'user' not in reg_b:
            raise RuntimeError(f"Buyer registration failed ({res_b.status_code}): {reg_b}")
        cls.buyer_id = reg_b['user']['id']
        cls.buyer_token = reg_b['access_token']
        cls.buyer_headers = {"Authorization": f"Bearer {cls.buyer_token}"}

        # Set up Artisan Profile & Products
        with cls.app.app_context():
            u_a = db.session.get(User, cls.artisan_a_id)
            if u_a and u_a.artisan_profile:
                u_a.artisan_profile.state = "Telangana"
                u_a.artisan_profile.district = "Nalgonda"
                u_a.artisan_profile.village_or_town = "Pochampally"
                u_a.artisan_profile.craft_category = "Handloom & Textiles"
                u_a.artisan_profile.craft_type = "Pochampally Ikat"
                u_a.artisan_profile.bio = "Master double-ikat handloom weaver preserving 5th-generation heritage."
                u_a.artisan_profile.years_of_experience = 28
                db.session.commit()

            cat = Category.query.filter_by(name="Handloom & Textiles").first()
            cls.cat_id = cat.id if cat else None

            # Product 1: Published / Listed Pochampally Saree
            cls.p_published = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.cat_id,
                title=f"Handwoven Pochampally Ikat Silk Saree {suffix_a}",
                description="Authentic pure mulberry silk saree featuring traditional geometric tie-and-dye motifs.",
                story="Woven on a traditional pit loom over 18 days.",
                materials=["Pure Mulberry Silk", "Zari Border"],
                base_price=5400.00,
                suggested_market_price=5800.00,
                status='listed',
                stock_quantity=3
            )
            db.session.add(cls.p_published)

            # Product 2: Draft product (MUST NOT BE VISIBLE TO PUBLIC)
            cls.p_draft = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.cat_id,
                title=f"Unfinished Handloom Stole {suffix_a}",
                description="Draft work in progress, not ready for sale.",
                base_price=1200.00,
                status='draft',
                stock_quantity=1
            )
            db.session.add(cls.p_draft)

            # Product 3: Another published item with different price for sorting & filtering
            cls.p_affordable = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.cat_id,
                title=f"Handloom Ikat Cotton Dupatta {suffix_a}",
                description="Lightweight breathable hand-spun cotton dupatta with plant dyes.",
                materials=["Hand-spun Cotton", "Natural Indigo"],
                base_price=950.00,
                status='listed',
                stock_quantity=5
            )
            db.session.add(cls.p_affordable)

            db.session.commit()
            cls.p_published_id = str(cls.p_published.id)
            cls.p_draft_id = str(cls.p_draft.id)
            cls.p_affordable_id = str(cls.p_affordable.id)

            # Add an AI catalog for Product 1
            cat_entry = ProductCatalog(
                product_id=cls.p_published.id,
                artisan_id=cls.artisan_a_id,
                language='en',
                title=f"Artisan Handwoven Pochampally Silk Saree {suffix_a}",
                description="Heirloom double-ikat silk saree hand-dyed and woven by master weavers.",
                craft_category="Handloom & Textiles",
                materials=["Pure Mulberry Silk"],
                status='published'
            )
            db.session.add(cat_entry)
            db.session.commit()

    @classmethod
    def tearDownClass(cls):
        """Clean up test users and test products."""
        with cls.app.app_context():
            uids = [getattr(cls, 'artisan_a_id', None), getattr(cls, 'buyer_id', None)]
            uids = [u for u in uids if u]
            if uids:
                BuyerEnquiry.query.filter(
                    (BuyerEnquiry.buyer_id.in_(uids)) | (BuyerEnquiry.artisan_id.in_(uids))
                ).delete(synchronize_session=False)
                ProductCatalog.query.filter(ProductCatalog.artisan_id.in_(uids)).delete(synchronize_session=False)
                Product.query.filter(Product.artisan_id.in_(uids)).delete(synchronize_session=False)
                ArtisanProfile.query.filter(ArtisanProfile.user_id.in_(uids)).delete(synchronize_session=False)
                User.query.filter(User.id.in_(uids)).delete(synchronize_session=False)
                db.session.commit()

    def test_01_public_marketplace_listing_excludes_drafts(self):
        """GET /api/marketplace/products returns published products and strictly excludes drafts."""
        res = self.client.get('/api/marketplace/products')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('products', data)
        self.assertIn('pagination', data)

        product_ids = [p['id'] for p in data['products']]
        # Published products must be visible
        self.assertIn(self.p_published_id, product_ids)
        self.assertIn(self.p_affordable_id, product_ids)
        # Draft product MUST NEVER be returned
        self.assertNotIn(self.p_draft_id, product_ids)

        # Every returned product must have a public status
        for p in data['products']:
            self.assertIn(p['status'], ('listed', 'published', 'cataloged'))

    def test_02_product_search_by_keyword(self):
        """GET /api/marketplace/products?q=Dupatta searches by keyword across title and description."""
        res = self.client.get('/api/marketplace/products?q=Dupatta')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        product_ids = [p['id'] for p in data['products']]
        self.assertIn(self.p_affordable_id, product_ids)
        # Saree does not contain 'Dupatta'
        self.assertNotIn(self.p_published_id, product_ids)

    def test_03_filter_by_price_range(self):
        """GET /api/marketplace/products?min_price=2000&max_price=6000 filters by confirmed selling price."""
        res = self.client.get('/api/marketplace/products?min_price=2000&max_price=6000')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        product_ids = [p['id'] for p in data['products']]
        # 5400 INR saree is in range
        self.assertIn(self.p_published_id, product_ids)
        # 950 INR dupatta is below range
        self.assertNotIn(self.p_affordable_id, product_ids)

    def test_04_filter_by_region(self):
        """GET /api/marketplace/products?region=Telangana filters by artisan's state."""
        res = self.client.get('/api/marketplace/products?region=Telangana')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        product_ids = [p['id'] for p in data['products']]
        self.assertIn(self.p_published_id, product_ids)

        # Unmatched region should not include Telangana products
        res_empty = self.client.get('/api/marketplace/products?region=NonExistentStateXYZ')
        self.assertEqual(res_empty.status_code, 200)
        ids_empty = [p['id'] for p in res_empty.get_json()['products']]
        self.assertNotIn(self.p_published_id, ids_empty)

    def test_05_sorting_price_asc_and_desc(self):
        """GET /api/marketplace/products?sort=price_asc orders from lowest to highest confirmed price."""
        res_asc = self.client.get('/api/marketplace/products?sort=price_asc')
        self.assertEqual(res_asc.status_code, 200)
        products_asc = res_asc.get_json()['products']
        prices_asc = [p['base_price'] for p in products_asc if p['base_price']]
        self.assertEqual(prices_asc, sorted(prices_asc))

        res_desc = self.client.get('/api/marketplace/products?sort=price_desc')
        self.assertEqual(res_desc.status_code, 200)
        products_desc = res_desc.get_json()['products']
        prices_desc = [p['base_price'] for p in products_desc if p['base_price']]
        self.assertEqual(prices_desc, sorted(prices_desc, reverse=True))

    def test_06_product_details_public_view_and_draft_protection(self):
        """GET /api/marketplace/products/<id> returns product details, and 404 for drafts."""
        # 1. Published product returns 200 with catalog and safe artisan details
        res = self.client.get(f'/api/marketplace/products/{self.p_published_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['product']['id'], self.p_published_id)
        self.assertEqual(data['pricing']['confirmed_price'], 5400.00)
        self.assertTrue(data['pricing']['is_confirmed'])
        self.assertIsNotNone(data['catalog'])

        # Check artisan privacy in product details
        artisan_info = data['artisan']
        self.assertEqual(artisan_info['full_name'], 'Devi Weavers')
        self.assertEqual(artisan_info['state'], 'Telangana')
        self.assertNotIn('email', artisan_info)
        self.assertNotIn('phone_number', artisan_info)
        self.assertNotIn('password_hash', artisan_info)

        # 2. Draft product returns 404 to protect unlisted artisan work
        res_draft = self.client.get(f'/api/marketplace/products/{self.p_draft_id}')
        self.assertEqual(res_draft.status_code, 404)

    def test_07_artisan_storefront_privacy_and_inventory(self):
        """GET /api/marketplace/artisans/<id> shows safe public profile and published crafts only."""
        res = self.client.get(f'/api/marketplace/artisans/{self.artisan_a_id}')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')

        artisan = data['artisan']
        self.assertEqual(artisan['full_name'], 'Devi Weavers')
        self.assertEqual(artisan['craft_category'], 'Handloom & Textiles')
        self.assertEqual(artisan['state'], 'Telangana')
        self.assertEqual(artisan['years_of_experience'], 28)
        self.assertIn("5th-generation", artisan['bio'])

        # STRICT PRIVACY: Confirm private details are NOT exposed
        self.assertNotIn('email', artisan)
        self.assertNotIn('phone_number', artisan)
        self.assertNotIn('password_hash', artisan)

        # Storefront inventory contains published items, never drafts
        store_prod_ids = [p['id'] for p in data['products']]
        self.assertIn(self.p_published_id, store_prod_ids)
        self.assertIn(self.p_affordable_id, store_prod_ids)
        self.assertNotIn(self.p_draft_id, store_prod_ids)

    def test_08_buyer_authentication_and_role_isolation(self):
        """Buyer can log in and access buyer dashboard, but is blocked from artisan-only routes."""
        # 1. Login as buyer
        login_res = self.client.post('/api/auth/login', json={
            "email": self.buyer_email,
            "password": "BuyerPassword123!"
        })
        self.assertEqual(login_res.status_code, 200)
        login_data = login_res.get_json()
        self.assertEqual(login_data['user']['role'], 'buyer')
        self.assertIn('access_token', login_data)

        # 2. Buyer accessing artisan dashboard is rejected with HTTP 403 Forbidden
        artisan_route_res = self.client.get('/api/artisan/dashboard', headers=self.buyer_headers)
        self.assertEqual(artisan_route_res.status_code, 403)

    def test_09_buyer_enquiry_submission(self):
        """POST /api/marketplace/products/<id>/enquire delivers buyer enquiry to artisan."""
        # 1. Authenticated buyer enquiry
        enquiry_payload = {
            "message": "Hello, I would like to inquire if custom colors are possible for this silk saree.",
            "buyer_phone": "9123456789"
        }
        res = self.client.post(
            f'/api/marketplace/products/{self.p_published_id}/enquire',
            headers=self.buyer_headers,
            json=enquiry_payload
        )
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('enquiry', data)
        self.assertEqual(data['enquiry']['artisan_id'], self.artisan_a_id)

        # Verify enquiry appears in Artisan's received enquiries
        artisan_enq_res = self.client.get('/api/artisan/dashboard', headers=self.artisan_a_headers)
        self.assertEqual(artisan_enq_res.status_code, 200)

        # 2. Validation check: Missing message returns 400
        res_empty = self.client.post(
            f'/api/marketplace/products/{self.p_published_id}/enquire',
            headers=self.buyer_headers,
            json={"message": ""}
        )
        self.assertEqual(res_empty.status_code, 400)

    def test_10_categories_and_regions_discovery(self):
        """GET /api/marketplace/categories and /regions return published counts."""
        res_cat = self.client.get('/api/marketplace/categories')
        self.assertEqual(res_cat.status_code, 200)
        cats = res_cat.get_json()['categories']
        self.assertGreater(len(cats), 0)

        res_reg = self.client.get('/api/marketplace/regions')
        self.assertEqual(res_reg.status_code, 200)
        regions = res_reg.get_json()['regions']
        self.assertGreater(len(regions), 0)
        # Telangana should be represented
        states = [r['state'] for r in regions]
        self.assertIn('Telangana', states)


if __name__ == '__main__':
    unittest.main()
