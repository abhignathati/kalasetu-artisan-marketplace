"""
Comprehensive tests for KalaSetu Genuine Product Marketplace Integrity.
Verifies that only genuine, approved artisan products appear in the buyer marketplace,
and strictly excludes drafts, rejected, archived, and demo/mock items.
"""
import uuid
import unittest
from app import create_app
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, ProductCatalog, Category
from app.services.marketplace_service import MarketplaceService
from app.services.ai_catalog_service import AICatalogService


class TestMarketplaceGenuineFiltering(unittest.TestCase):
    """Test suite verifying genuine product marketplace rules and catalog integrity."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
        cls.created_user_ids = []

        with cls.app.app_context():
            # Get or create craft category
            cls.category = Category.query.filter_by(name="Handloom & Textiles").first()
            if not cls.category:
                cls.category = Category(name="Handloom & Textiles", description="Handwoven fabrics")
                db.session.add(cls.category)
                db.session.commit()
            cls.cat_id = cls.category.id

            # 1. Register Genuine Test Artisan
            cls.suffix = uuid.uuid4().hex[:8]
            artisan = User(
                email=f"genuine_artisan_{cls.suffix}@testartisan.org",
                full_name=f"Master Weaver {cls.suffix}",
                role="artisan",
                phone_number=f"98{int(cls.suffix, 16) % 100000000:08d}",
                is_active=True
            )
            artisan.set_password("Password123!")
            db.session.add(artisan)
            db.session.flush()
            cls.artisan_id = artisan.id
            cls.created_user_ids.append(artisan.id)

            profile = ArtisanProfile(
                user_id=artisan.id,
                craft_category="Handloom & Textiles",
                craft_type="Pochampally Ikat",
                state="Telangana",
                district="Yadadri",
                village_or_town="Pochampally",
                years_of_experience=20,
                bio="Heritage handloom weaver with 20 years experience."
            )
            db.session.add(profile)

            # 2. Register a Buyer User
            buyer = User(
                email=f"genuine_buyer_{cls.suffix}@testbuyer.org",
                full_name=f"Patron {cls.suffix}",
                role="buyer",
                phone_number=f"91{int(cls.suffix, 16) % 100000000:08d}",
                is_active=True
            )
            buyer.set_password("BuyerPassword123!")
            db.session.add(buyer)
            db.session.flush()
            cls.buyer_id = buyer.id
            cls.created_user_ids.append(buyer.id)

            # 3. Create Real Listed Product
            cls.p_listed = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Genuine Mulberry Silk Saree {cls.suffix}",
                description="Authentic handwoven pure silk saree with natural plant dyes.",
                story="Woven over 15 days on an indigenous pit loom.",
                materials=["Pure Mulberry Silk", "Zari"],
                base_price=6500.00,
                status='listed',
                stock_quantity=2,
                image_url="/api/uploads/products/sample_silk.jpg",
                is_demo=False
            )
            db.session.add(cls.p_listed)
            db.session.flush()

            # 4. Create Draft Product (MUST NOT appear)
            cls.p_draft = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Unfinished Work In Progress {cls.suffix}",
                description="Draft product still being assembled by artisan.",
                base_price=1200.00,
                status='draft',
                stock_quantity=1,
                is_demo=False
            )
            db.session.add(cls.p_draft)

            # 5. Create Rejected Product (MUST NOT appear)
            cls.p_rejected = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Rejected Product Non Authentic {cls.suffix}",
                description="Fails craft verification requirements.",
                base_price=900.00,
                status='rejected',
                stock_quantity=1,
                is_demo=False
            )
            db.session.add(cls.p_rejected)

            # 6. Create Archived Product (MUST NOT appear)
            cls.p_archived = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Archived Discontinued Product {cls.suffix}",
                description="Discontinued seasonal creation.",
                base_price=3500.00,
                status='archived',
                stock_quantity=0,
                is_demo=False
            )
            db.session.add(cls.p_archived)

            # 7. Create Demo/Mock Product (MUST NOT appear)
            cls.p_demo = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Demo Mock Testing Craft {cls.suffix}",
                description="Mock sample product created for automated testing only.",
                base_price=999.00,
                status='listed',
                stock_quantity=5,
                image_url="/api/uploads/products/demo.jpg",
                is_demo=True
            )
            db.session.add(cls.p_demo)

            # 8. Create Multilingual Catalogs for Real Listed Product (en and te)
            cat_en = ProductCatalog(
                product_id=cls.p_listed.id,
                artisan_id=cls.artisan_id,
                language='en',
                title=f"Genuine Mulberry Silk Saree {cls.suffix}",
                description="Authentic handwoven pure silk saree with natural plant dyes.",
                craft_category="Handloom & Textiles",
                materials=["Pure Mulberry Silk", "Zari"],
                status='listed'
            )
            cat_te = ProductCatalog(
                product_id=cls.p_listed.id,
                artisan_id=cls.artisan_id,
                language='te',
                title=f"స్వచ్ఛమైన మల్బరీ పట్టు చీర {cls.suffix}",
                description="సహజమైన రంగులతో చేనేత మగ్గంపై నేసిన అసలైన పట్టు చీర.",
                craft_category="చేనేత వస్త్రాలు",
                materials=["మల్బరీ పట్టు", "జరీ"],
                status='listed'
            )
            db.session.add(cat_en)
            db.session.add(cat_te)

            db.session.commit()
            cls.p_listed_id = str(cls.p_listed.id)
            cls.p_draft_id = str(cls.p_draft.id)
            cls.p_rejected_id = str(cls.p_rejected.id)
            cls.p_archived_id = str(cls.p_archived.id)
            cls.p_demo_id = str(cls.p_demo.id)

    @classmethod
    def tearDownClass(cls):
        """Strictly cleans up all created test users and cascaded products to prevent database pollution."""
        with cls.app.app_context():
            if cls.created_user_ids:
                ProductCatalog.query.filter(ProductCatalog.artisan_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                Product.query.filter(Product.artisan_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                User.query.filter(User.id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                db.session.commit()

    def test_01_real_listed_artisan_products_appear(self):
        """Real listed product with active artisan appears in marketplace and featured."""
        res = self.client.get('/api/marketplace/products')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        product_ids = [p['id'] for p in data['products']]
        self.assertIn(self.p_listed_id, product_ids)

        # Also appears in featured products
        feat_res = self.client.get('/api/marketplace/featured')
        self.assertEqual(feat_res.status_code, 200)
        feat_data = feat_res.get_json()
        feat_ids = [p['id'] for p in feat_data['featured_products']]
        self.assertIn(self.p_listed_id, feat_ids)

    def test_02_draft_products_do_not_appear(self):
        """Draft products are strictly excluded from public marketplace."""
        res = self.client.get('/api/marketplace/products')
        self.assertEqual(res.status_code, 200)
        product_ids = [p['id'] for p in res.get_json()['products']]
        self.assertNotIn(self.p_draft_id, product_ids)

        # Details endpoint for draft returns 404
        detail_res = self.client.get(f'/api/marketplace/products/{self.p_draft_id}')
        self.assertEqual(detail_res.status_code, 404)

    def test_03_rejected_and_archived_products_do_not_appear(self):
        """Rejected and archived products are never returned in public marketplace."""
        res = self.client.get('/api/marketplace/products')
        self.assertEqual(res.status_code, 200)
        product_ids = [p['id'] for p in res.get_json()['products']]
        self.assertNotIn(self.p_rejected_id, product_ids)
        self.assertNotIn(self.p_archived_id, product_ids)

    def test_04_demo_and_mock_products_do_not_appear(self):
        """Demo/mock products (is_demo=True) are strictly excluded from public marketplace."""
        res = self.client.get('/api/marketplace/products')
        self.assertEqual(res.status_code, 200)
        product_ids = [p['id'] for p in res.get_json()['products']]
        self.assertNotIn(self.p_demo_id, product_ids)

        # Featured also excludes demo products
        feat_res = self.client.get('/api/marketplace/featured')
        self.assertEqual(feat_res.status_code, 200)
        feat_ids = [p['id'] for p in feat_res.get_json()['featured_products']]
        self.assertNotIn(self.p_demo_id, feat_ids)

    def test_05_ai_catalog_suggestions_not_published_automatically(self):
        """AI catalog generation sets status to 'draft' and does not auto-publish."""
        with self.app.app_context():
            # Create a draft product
            test_prod = Product(
                artisan_id=self.artisan_id,
                category_id=self.cat_id,
                title="Unpublished Craft Draft",
                base_price=1000.00,
                status='draft',
                is_demo=False
            )
            db.session.add(test_prod)
            db.session.flush()

            # Normalization returns status='draft'
            normalized = AICatalogService._normalize_catalog_fields({
                'product_name': 'AI Suggested Saree',
                'craft_type': 'Handloom'
            }, fallback_product=test_prod)
            self.assertEqual(normalized['status'], 'draft')

            # Clean up test_prod
            db.session.delete(test_prod)
            db.session.commit()

    def test_06_catalogs_linked_to_existing_products_and_correct_artisan(self):
        """Catalog records must link to existing product and correct artisan."""
        with self.app.app_context():
            cats = ProductCatalog.query.filter_by(product_id=self.p_listed_id).all()
            self.assertGreaterEqual(len(cats), 2)
            for c in cats:
                self.assertEqual(str(c.product_id), self.p_listed_id)
                self.assertEqual(str(c.artisan_id), str(self.artisan_id))

    def test_07_duplicate_language_catalogs_single_product_card(self):
        """Product with both English and Telugu catalogs produces exactly 1 product card."""
        res_en = self.client.get('/api/marketplace/products?lang=en')
        self.assertEqual(res_en.status_code, 200)
        prods_en = res_en.get_json()['products']
        matching_en = [p for p in prods_en if p['id'] == self.p_listed_id]
        # Exactly 1 product card, never duplicated
        self.assertEqual(len(matching_en), 1)
        self.assertIn("Genuine Mulberry Silk Saree", matching_en[0]['title'])

        # Telugu request overlays Telugu content on the single product card
        res_te = self.client.get('/api/marketplace/products?lang=te')
        self.assertEqual(res_te.status_code, 200)
        prods_te = res_te.get_json()['products']
        matching_te = [p for p in prods_te if p['id'] == self.p_listed_id]
        self.assertEqual(len(matching_te), 1)
        self.assertIn("స్వచ్ఛమైన మల్బరీ పట్టు చీర", matching_te[0]['title'])

    def test_08_empty_marketplace_behavior(self):
        """Filtering by non-existent term returns empty list and pagination total 0."""
        res = self.client.get('/api/marketplace/products?q=NonExistentZzzzCraft')
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(len(data['products']), 0)
        self.assertEqual(data['pagination']['total'], 0)


if __name__ == '__main__':
    unittest.main()
