"""
Test suite for Buyer-Exclusive Shopping Cart and Role-Based Authorization.
Validates that only users with the 'buyer' role can access cart endpoints and purchase workflows.
Artisans, Admins, and Unauthenticated users are strictly blocked.
Multi-tenant isolation ensures buyers cannot access other buyers' carts.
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
from app.models.product import Product, Category
from app.models.cart import CartItem
from app.models.order import Order, OrderItem, OrderStatusHistory


class CartRoleAuthorizationTests(unittest.TestCase):
    """Test suite verifying Cart endpoints are exclusively accessible to buyers."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()
        cls.created_user_ids = []

        cls.suffix = uuid.uuid4().hex[:8]

        # 1. Register Artisan
        res_art = cls.client.post('/api/auth/register', json={
            "email": f"cart_artisan_{cls.suffix}@crafts.org",
            "password": "Password123!",
            "full_name": "Test Artisan",
            "role": "artisan",
            "phone_number": f"98{int(cls.suffix, 16) % 100000000:08d}"
        })
        reg_art = res_art.get_json() or {}
        cls.artisan_id = reg_art['user']['id']
        cls.artisan_token = reg_art['access_token']
        cls.artisan_headers = {"Authorization": f"Bearer {cls.artisan_token}"}
        cls.created_user_ids.append(cls.artisan_id)

        # 2. Create Admin directly in database and log in to obtain JWT
        cls.admin_email = f"cart_admin_{cls.suffix}@admin.org"
        cls.admin_password = "Password123!"
        with cls.app.app_context():
            admin = User(
                email=cls.admin_email,
                full_name="Test Admin",
                role="admin",
                preferred_language="en",
                is_active=True
            )
            admin.set_password(cls.admin_password)
            db.session.add(admin)
            db.session.commit()
            cls.admin_id = str(admin.id)
            cls.created_user_ids.append(cls.admin_id)

        res_adm = cls.client.post('/api/auth/login', json={
            "email": cls.admin_email,
            "password": cls.admin_password
        })
        reg_adm = res_adm.get_json() or {}
        cls.admin_token = reg_adm['access_token']
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

        # 3. Register Buyer 1
        res_b1 = cls.client.post('/api/auth/register', json={
            "email": f"cart_buyer1_{cls.suffix}@patron.org",
            "password": "BuyerPassword123!",
            "full_name": "Test Buyer One",
            "role": "buyer",
            "phone_number": f"96{int(cls.suffix, 16) % 100000000:08d}"
        })
        reg_b1 = res_b1.get_json() or {}
        cls.buyer1_id = reg_b1['user']['id']
        cls.buyer1_token = reg_b1['access_token']
        cls.buyer1_headers = {"Authorization": f"Bearer {cls.buyer1_token}"}
        cls.created_user_ids.append(cls.buyer1_id)

        # 4. Register Buyer 2 (for multi-tenant isolation testing)
        res_b2 = cls.client.post('/api/auth/register', json={
            "email": f"cart_buyer2_{cls.suffix}@patron.org",
            "password": "BuyerPassword123!",
            "full_name": "Test Buyer Two",
            "role": "buyer",
            "phone_number": f"95{int(cls.suffix, 16) % 100000000:08d}"
        })
        reg_b2 = res_b2.get_json() or {}
        cls.buyer2_id = reg_b2['user']['id']
        cls.buyer2_token = reg_b2['access_token']
        cls.buyer2_headers = {"Authorization": f"Bearer {cls.buyer2_token}"}
        cls.created_user_ids.append(cls.buyer2_id)

        # 5. Create active product belonging to Artisan
        with cls.app.app_context():
            cat = Category.query.first()
            if not cat:
                cat = Category(name="Handloom & Textiles", description="Weaving")
                db.session.add(cat)
                db.session.flush()

            cls.cat_id = cat.id

            prod = Product(
                artisan_id=cls.artisan_id,
                category_id=cls.cat_id,
                title=f"Handwoven Pashmina Shawl {cls.suffix}",
                description="Pure Kashmiri Pashmina wool shawl.",
                base_price=3200.00,
                stock_quantity=10,
                status='listed',
                is_demo=False
            )
            db.session.add(prod)
            db.session.commit()
            cls.product_id = str(prod.id)

    @classmethod
    def tearDownClass(cls):
        """Clean up test records strictly to prevent database pollution."""
        with cls.app.app_context():
            if cls.created_user_ids:
                from app.models.notification import Notification
                from app.models.artisan_profile import ArtisanProfile

                Notification.query.filter(Notification.user_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                CartItem.query.filter(CartItem.buyer_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                test_orders = Order.query.filter(
                    (Order.buyer_id.in_(cls.created_user_ids)) | (Order.artisan_id.in_(cls.created_user_ids))
                ).all()
                order_ids = [o.id for o in test_orders]
                if order_ids:
                    OrderStatusHistory.query.filter(OrderStatusHistory.order_id.in_(order_ids)).delete(synchronize_session=False)
                    OrderItem.query.filter(OrderItem.order_id.in_(order_ids)).delete(synchronize_session=False)
                    Order.query.filter(Order.id.in_(order_ids)).delete(synchronize_session=False)

                Product.query.filter(Product.artisan_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                ArtisanProfile.query.filter(ArtisanProfile.user_id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                User.query.filter(User.id.in_(cls.created_user_ids)).delete(synchronize_session=False)
                db.session.commit()

    def test_01_unauthenticated_cart_access_rejected(self):
        """Unauthenticated requests to cart endpoints return HTTP 401 Unauthorized."""
        res_get = self.client.get('/api/cart')
        self.assertEqual(res_get.status_code, 401)

        res_post = self.client.post('/api/cart', json={"product_id": self.product_id, "quantity": 1})
        self.assertEqual(res_post.status_code, 401)

        res_put = self.client.put(f'/api/cart/{self.product_id}', json={"quantity": 2})
        self.assertEqual(res_put.status_code, 401)

        res_del = self.client.delete(f'/api/cart/{self.product_id}')
        self.assertEqual(res_del.status_code, 401)

        res_clear = self.client.delete('/api/cart')
        self.assertEqual(res_clear.status_code, 401)

    def test_02_artisan_cart_access_forbidden(self):
        """Artisan users receive HTTP 403 Forbidden when attempting any cart action."""
        # 1. View cart
        res_get = self.client.get('/api/cart', headers=self.artisan_headers)
        self.assertEqual(res_get.status_code, 403)
        self.assertEqual(res_get.get_json()['error'], 'Forbidden')

        # 2. Add to cart
        res_post = self.client.post('/api/cart', headers=self.artisan_headers, json={
            "product_id": self.product_id,
            "quantity": 1
        })
        self.assertEqual(res_post.status_code, 403)

        # 3. Update quantity
        res_put = self.client.put(f'/api/cart/{self.product_id}', headers=self.artisan_headers, json={
            "quantity": 2
        })
        self.assertEqual(res_put.status_code, 403)

        # 4. Remove item
        res_del = self.client.delete(f'/api/cart/{self.product_id}', headers=self.artisan_headers)
        self.assertEqual(res_del.status_code, 403)

        # 5. Clear cart
        res_clear = self.client.delete('/api/cart', headers=self.artisan_headers)
        self.assertEqual(res_clear.status_code, 403)

        # 6. Purchase workflow (POST /api/orders) is forbidden for artisans
        res_order = self.client.post('/api/orders', headers=self.artisan_headers, json={
            "product_id": self.product_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Test Artisan",
                "phone": "9800000000",
                "street": "123 Craft St",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500001"
            }
        })
        self.assertEqual(res_order.status_code, 403)

    def test_03_admin_cart_access_forbidden(self):
        """Admin users receive HTTP 403 Forbidden when attempting buyer cart operations."""
        # 1. View cart
        res_get = self.client.get('/api/cart', headers=self.admin_headers)
        self.assertEqual(res_get.status_code, 403)
        self.assertEqual(res_get.get_json()['error'], 'Forbidden')

        # 2. Add to cart
        res_post = self.client.post('/api/cart', headers=self.admin_headers, json={
            "product_id": self.product_id,
            "quantity": 1
        })
        self.assertEqual(res_post.status_code, 403)

        # 3. Update quantity
        res_put = self.client.put(f'/api/cart/{self.product_id}', headers=self.admin_headers, json={
            "quantity": 2
        })
        self.assertEqual(res_put.status_code, 403)

        # 4. Remove item
        res_del = self.client.delete(f'/api/cart/{self.product_id}', headers=self.admin_headers)
        self.assertEqual(res_del.status_code, 403)

        # 5. Purchase workflow (POST /api/orders) is forbidden for admin
        res_order = self.client.post('/api/orders', headers=self.admin_headers, json={
            "product_id": self.product_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Admin User",
                "phone": "9700000000",
                "street": "Admin Ave",
                "city": "New Delhi",
                "state": "Delhi",
                "postal_code": "110001"
            }
        })
        self.assertEqual(res_order.status_code, 403)

    def test_04_buyer_can_view_and_manage_cart(self):
        """Buyer role can add, view, update quantities, and remove items in their cart."""
        # 1. Initially empty cart
        res_empty = self.client.get('/api/cart', headers=self.buyer1_headers)
        self.assertEqual(res_empty.status_code, 200)
        self.assertEqual(res_empty.get_json()['count'], 0)
        self.assertEqual(res_empty.get_json()['subtotal'], 0.0)

        # 2. Add product to cart
        res_add = self.client.post('/api/cart', headers=self.buyer1_headers, json={
            "product_id": self.product_id,
            "quantity": 2
        })
        self.assertEqual(res_add.status_code, 201)
        data_add = res_add.get_json()
        self.assertEqual(data_add['status'], 'success')
        self.assertEqual(data_add['item']['quantity'], 2)
        cart_item_id = data_add['item']['id']

        # 3. View cart with populated item
        res_view = self.client.get('/api/cart', headers=self.buyer1_headers)
        self.assertEqual(res_view.status_code, 200)
        view_data = res_view.get_json()
        self.assertEqual(view_data['count'], 2)
        self.assertEqual(view_data['subtotal'], 6400.00)
        self.assertEqual(len(view_data['items']), 1)

        # 4. Update quantity
        res_upd = self.client.put(f'/api/cart/{cart_item_id}', headers=self.buyer1_headers, json={
            "quantity": 3
        })
        self.assertEqual(res_upd.status_code, 200)
        self.assertEqual(res_upd.get_json()['item']['quantity'], 3)

        # 5. Verify updated subtotal
        res_view2 = self.client.get('/api/buyer/cart', headers=self.buyer1_headers)
        self.assertEqual(res_view2.status_code, 200)
        self.assertEqual(res_view2.get_json()['count'], 3)
        self.assertEqual(res_view2.get_json()['subtotal'], 9600.00)

        # 6. Remove item
        res_rem = self.client.delete(f'/api/cart/{cart_item_id}', headers=self.buyer1_headers)
        self.assertEqual(res_rem.status_code, 200)

        # 7. Verify cart is empty again
        res_final = self.client.get('/api/cart', headers=self.buyer1_headers)
        self.assertEqual(res_final.get_json()['count'], 0)

    def test_05_buyer_multi_tenant_isolation(self):
        """Buyer A cannot view, modify, or delete Buyer B's cart items."""
        # 1. Buyer 1 adds product to their cart
        res_b1_add = self.client.post('/api/cart', headers=self.buyer1_headers, json={
            "product_id": self.product_id,
            "quantity": 1
        })
        self.assertEqual(res_b1_add.status_code, 201)
        b1_item_id = res_b1_add.get_json()['item']['id']

        # 2. Buyer 2 views their own cart -> must be empty
        res_b2_view = self.client.get('/api/cart', headers=self.buyer2_headers)
        self.assertEqual(res_b2_view.status_code, 200)
        self.assertEqual(res_b2_view.get_json()['count'], 0)
        self.assertEqual(len(res_b2_view.get_json()['items']), 0)

        # 3. Buyer 2 attempts to update Buyer 1's cart item -> 404 (multi-tenant isolation)
        res_b2_tamper = self.client.put(f'/api/cart/{b1_item_id}', headers=self.buyer2_headers, json={
            "quantity": 10
        })
        self.assertEqual(res_b2_tamper.status_code, 404)

        # 4. Buyer 2 attempts to delete Buyer 1's cart item -> 404
        res_b2_del = self.client.delete(f'/api/cart/{b1_item_id}', headers=self.buyer2_headers)
        self.assertEqual(res_b2_del.status_code, 404)

        # 5. Verify Buyer 1's cart is intact
        res_b1_check = self.client.get('/api/cart', headers=self.buyer1_headers)
        self.assertEqual(res_b1_check.get_json()['count'], 1)

        # Clean up
        self.client.delete('/api/cart', headers=self.buyer1_headers)

    def test_06_buyer_checkout_workflow_order_creation(self):
        """Buyer can successfully proceed through the purchase/order creation workflow."""
        res_order = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Test Buyer One",
                "phone": "9600000000",
                "street": "456 Heritage Way",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500034"
            },
            "buyer_notes": "Handle with care."
        })
        self.assertEqual(res_order.status_code, 201)
        data = res_order.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('order', data)
        self.assertEqual(data['order']['buyer_id'], self.buyer1_id)

    def test_07_cart_validation_and_stock_limits(self):
        """Cart rejects invalid quantities, non-existent products, and excess stock."""
        # Non-existent product -> 404
        fake_id = str(uuid.uuid4())
        res_404 = self.client.post('/api/cart', headers=self.buyer1_headers, json={
            "product_id": fake_id,
            "quantity": 1
        })
        self.assertEqual(res_404.status_code, 404)

        # Quantity 0 or negative on add -> 400
        res_neg = self.client.post('/api/cart', headers=self.buyer1_headers, json={
            "product_id": self.product_id,
            "quantity": 0
        })
        self.assertEqual(res_neg.status_code, 400)

        # Excess stock (product stock is 10, try adding 99) -> 400
        res_excess = self.client.post('/api/cart', headers=self.buyer1_headers, json={
            "product_id": self.product_id,
            "quantity": 99
        })
        self.assertEqual(res_excess.status_code, 400)
        self.assertIn('Insufficient stock', res_excess.get_json()['message'])

    def test_08_alias_endpoints_match(self):
        """Both /api/cart and /api/buyer/cart work equivalently with buyer role enforcement."""
        res_c1 = self.client.get('/api/cart', headers=self.buyer1_headers)
        res_c2 = self.client.get('/api/buyer/cart', headers=self.buyer1_headers)
        self.assertEqual(res_c1.status_code, 200)
        self.assertEqual(res_c2.status_code, 200)

        # Non-buyer forbidden on both
        res_art1 = self.client.get('/api/cart', headers=self.artisan_headers)
        res_art2 = self.client.get('/api/buyer/cart', headers=self.artisan_headers)
        self.assertEqual(res_art1.status_code, 403)
        self.assertEqual(res_art2.status_code, 403)


if __name__ == '__main__':
    unittest.main()
