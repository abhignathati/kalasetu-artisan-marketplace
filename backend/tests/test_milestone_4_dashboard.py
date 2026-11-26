"""
Automated Test Suite for Milestone 4: Artisan Dashboard & Product Management.
Connects directly to PostgreSQL database.
"""
import uuid
import unittest
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product, Category
from app.models.enquiry import BuyerEnquiry


class Milestone4DashboardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # Create test artisan
        unique_suffix = uuid.uuid4().hex[:8]
        cls.email = f"artisan_dash_{unique_suffix}@crafts.org"
        reg = cls.client.post('/api/auth/register', json={
            "email": cls.email,
            "password": "Password123!",
            "full_name": "Devi Prasad",
            "role": "artisan",
            "preferred_language": "te"
        }).get_json()
        cls.token = reg['access_token']
        cls.headers = {"Authorization": f"Bearer {cls.token}"}

    def test_01_dashboard_empty_state_and_profile_completion(self):
        """Test dashboard summary with 0 products and calculated completion."""
        res = self.client.get('/api/artisan/dashboard', headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['stats']['total_products'], 0)
        self.assertEqual(data['stats']['published_products'], 0)
        self.assertEqual(data['stats']['draft_products'], 0)
        self.assertEqual(data['stats']['total_enquiries'], 0)
        self.assertEqual(len(data['recent_products']), 0)

        # Profile completion percentage
        completion = data['profile_completion']
        self.assertIn('percentage', completion)
        self.assertIsInstance(completion['percentage'], int)
        self.assertIn('completed_fields', completion)
        self.assertIn('missing_fields', completion)

    def test_02_create_and_manage_products(self):
        """Test product creation, list, update, and deletion."""
        # 1. Fetch categories
        cat_res = self.client.get('/api/artisan/categories', headers=self.headers)
        self.assertEqual(cat_res.status_code, 200)
        cats = cat_res.get_json()['categories']
        cat_id = cats[0]['id'] if cats else None

        # 2. Create product
        prod_payload = {
            "title": "Pochampally Handwoven Silk Saree",
            "category_id": cat_id,
            "description": "Authentic geometric tie-and-dye silk saree hand-spun by master weavers.",
            "story": "Woven on traditional pit-looms using natural mulberry silk and non-toxic dyes.",
            "dimensions": "5.5 meters with 0.8m blouse piece",
            "materials": ["Pure Mulberry Silk", "Zari"],
            "base_price": 4500.00,
            "stock_quantity": 3,
            "status": "listed"
        }
        create_res = self.client.post('/api/artisan/products', json=prod_payload, headers=self.headers)
        self.assertEqual(create_res.status_code, 201)
        created_prod = create_res.get_json()['product']
        prod_id = created_prod['id']
        self.assertEqual(created_prod['title'], prod_payload['title'])
        self.assertEqual(created_prod['base_price'], 4500.00)
        self.assertEqual(created_prod['status'], 'listed')

        # 3. Create a second product in draft
        draft_payload = {
            "title": "Unfinished Ikat Dupatta",
            "category_id": cat_id,
            "base_price": 1200.00,
            "status": "draft"
        }
        self.client.post('/api/artisan/products', json=draft_payload, headers=self.headers)

        # 4. Check dashboard reflects stats accurately
        dash_res = self.client.get('/api/artisan/dashboard', headers=self.headers)
        dash_data = dash_res.get_json()
        self.assertEqual(dash_data['stats']['total_products'], 2)
        self.assertEqual(dash_data['stats']['published_products'], 1)
        self.assertEqual(dash_data['stats']['draft_products'], 1)
        self.assertEqual(len(dash_data['recent_products']), 2)

        # 5. Update product
        update_res = self.client.put(f'/api/artisan/products/{prod_id}', json={
            "title": "Updated Ikat Silk Saree",
            "base_price": 4800.00
        }, headers=self.headers)
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.get_json()['product']['title'], "Updated Ikat Silk Saree")
        self.assertEqual(update_res.get_json()['product']['base_price'], 4800.00)

        # 6. Delete product
        del_res = self.client.delete(f'/api/artisan/products/{prod_id}', headers=self.headers)
        self.assertEqual(del_res.status_code, 200)

        # 7. Confirm deletion
        get_deleted = self.client.get(f'/api/artisan/products/{prod_id}', headers=self.headers)
        self.assertEqual(get_deleted.status_code, 404)

    def test_03_artisan_data_isolation(self):
        """Security: Verify one artisan cannot access or modify another artisan's products."""
        # Create second artisan
        suffix2 = uuid.uuid4().hex[:8]
        reg2 = self.client.post('/api/auth/register', json={
            "email": f"artisan2_{suffix2}@crafts.org",
            "password": "Password123!",
            "full_name": "Second Maker",
            "role": "artisan"
        }).get_json()
        token2 = reg2['access_token']
        headers2 = {"Authorization": f"Bearer {token2}"}

        # Artisan 1 creates a product
        prod_res = self.client.post('/api/artisan/products', json={
            "title": "Secret Craft",
            "base_price": 999.00
        }, headers=self.headers)
        secret_prod_id = prod_res.get_json()['product']['id']

        # Artisan 2 attempts to view artisan 1's product
        hacked_get = self.client.get(f'/api/artisan/products/{secret_prod_id}', headers=headers2)
        self.assertEqual(hacked_get.status_code, 403)

        # Artisan 2 attempts to delete artisan 1's product
        hacked_del = self.client.delete(f'/api/artisan/products/{secret_prod_id}', headers=headers2)
        self.assertEqual(hacked_del.status_code, 403)

    def test_04_unauthorized_dashboard_access_blocked(self):
        """Security: Unauthorized users and non-artisan roles cannot access dashboard."""
        # 1. No token -> 401
        res_no_token = self.client.get('/api/artisan/dashboard')
        self.assertEqual(res_no_token.status_code, 401)

        # 2. Buyer token -> 403 Forbidden
        buyer_suffix = uuid.uuid4().hex[:8]
        buyer_reg = self.client.post('/api/auth/register', json={
            "email": f"buyer_dash_{buyer_suffix}@test.com",
            "password": "Password123!",
            "full_name": "Buyer Customer",
            "role": "buyer"
        }).get_json()
        buyer_token = buyer_reg['access_token']

        res_buyer = self.client.get('/api/artisan/dashboard', headers={"Authorization": f"Bearer {buyer_token}"})
        self.assertEqual(res_buyer.status_code, 403)
        self.assertEqual(res_buyer.get_json()['error'], 'Forbidden')

    def test_05_profile_completion_endpoint(self):
        """Test dedicated profile completion endpoint."""
        res = self.client.get('/api/artisan/profile/completion', headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('completion', data)
        self.assertIn('percentage', data['completion'])

    def test_06_enquiries_endpoint(self):
        """Test buyer enquiries endpoint returning real PostgreSQL enquiries."""
        res = self.client.get('/api/artisan/enquiries', headers=self.headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['count'], 0)
        self.assertIsInstance(data['enquiries'], list)


if __name__ == '__main__':
    unittest.main(verbosity=2)
