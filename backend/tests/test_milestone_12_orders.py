"""
Test suite for Milestone 12: Order Management & Purchase Workflow.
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
from app.models.product import Product, Category
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.notification import Notification


class Milestone12OrderTests(unittest.TestCase):
    """Test suite for Milestone 12 Order Management, Inventory & Fulfillment Workflow."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # 1. Register Artisan A
        suffix_a = uuid.uuid4().hex[:8]
        cls.artisan_a_email = f"ord_artisan_a_{suffix_a}@crafts.org"
        phone_a = f"98{int(suffix_a, 16) % 100000000:08d}"
        res_a = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_a_email,
            "password": "Password123!",
            "full_name": "Kavitha Weaves",
            "role": "artisan",
            "phone_number": phone_a
        })
        reg_a = res_a.get_json() or {}
        if 'user' not in reg_a:
            raise RuntimeError(f"Artisan A registration failed ({res_a.status_code}): {reg_a}")
        cls.artisan_a_id = reg_a['user']['id']
        cls.artisan_a_token = reg_a['access_token']
        cls.artisan_a_headers = {"Authorization": f"Bearer {cls.artisan_a_token}"}

        # 2. Register Artisan B (for multi-tenant isolation tests)
        suffix_b = uuid.uuid4().hex[:8]
        cls.artisan_b_email = f"ord_artisan_b_{suffix_b}@crafts.org"
        phone_b = f"97{int(suffix_b, 16) % 100000000:08d}"
        res_b = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_b_email,
            "password": "Password123!",
            "full_name": "Suresh Terracotta",
            "role": "artisan",
            "phone_number": phone_b
        })
        reg_b = res_b.get_json() or {}
        if 'user' not in reg_b:
            raise RuntimeError(f"Artisan B registration failed ({res_b.status_code}): {reg_b}")
        cls.artisan_b_id = reg_b['user']['id']
        cls.artisan_b_token = reg_b['access_token']
        cls.artisan_b_headers = {"Authorization": f"Bearer {cls.artisan_b_token}"}

        # 3. Register Buyer 1
        suffix_buyer1 = uuid.uuid4().hex[:8]
        cls.buyer1_email = f"ord_buyer1_{suffix_buyer1}@fairtrade.org"
        phone_buyer1 = f"91{int(suffix_buyer1, 16) % 100000000:08d}"
        res_b1 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer1_email,
            "password": "BuyerPassword123!",
            "full_name": "Meera Patel",
            "role": "buyer",
            "phone_number": phone_buyer1
        })
        reg_b1 = res_b1.get_json() or {}
        if 'user' not in reg_b1:
            raise RuntimeError(f"Buyer 1 registration failed ({res_b1.status_code}): {reg_b1}")
        cls.buyer1_id = reg_b1['user']['id']
        cls.buyer1_token = reg_b1['access_token']
        cls.buyer1_headers = {"Authorization": f"Bearer {cls.buyer1_token}"}

        # 4. Register Buyer 2 (for buyer isolation tests)
        suffix_buyer2 = uuid.uuid4().hex[:8]
        cls.buyer2_email = f"ord_buyer2_{suffix_buyer2}@fairtrade.org"
        phone_buyer2 = f"92{int(suffix_buyer2, 16) % 100000000:08d}"
        res_b2 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer2_email,
            "password": "BuyerPassword123!",
            "full_name": "Vikram Seth",
            "role": "buyer",
            "phone_number": phone_buyer2
        })
        reg_b2 = res_b2.get_json() or {}
        if 'user' not in reg_b2:
            raise RuntimeError(f"Buyer 2 registration failed ({res_b2.status_code}): {reg_b2}")
        cls.buyer2_id = reg_b2['user']['id']
        cls.buyer2_token = reg_b2['access_token']
        cls.buyer2_headers = {"Authorization": f"Bearer {cls.buyer2_token}"}

        # 5. Create Test Products for Artisan A with initial stock
        with cls.app.app_context():
            cat = Category.query.first()
            if not cat:
                cat = Category(name="Textiles & Handloom", slug="textiles-handloom")
                db.session.add(cat)
                db.session.commit()
            cls.category_id = cat.id

            prod1 = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.category_id,
                title="Pochampally Ikat Silk Scarf",
                description="Pure mulberry silk with natural dyes, handwoven by master weavers.",
                base_price=1250.00,
                stock_quantity=15,
                status="cataloged"
            )
            prod2 = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.category_id,
                title="Kalamkari Wall Hanging",
                description="Hand-painted cotton wall hanging using traditional motifs.",
                base_price=2400.00,
                stock_quantity=2,
                status="cataloged"
            )
            db.session.add_all([prod1, prod2])
            db.session.commit()
            cls.product1_id = str(prod1.id)
            cls.product2_id = str(prod2.id)

    def test_01_create_order_success(self):
        """Buyer places an order with valid payload, atomic stock decrement & artisan notification."""
        shipping = {
            "full_name": "Meera Patel",
            "phone": "9876543210",
            "street": "108 Lotus Colony, Jubilee Hills",
            "city": "Hyderabad",
            "state": "Telangana",
            "postal_code": "500033",
            "country": "India"
        }
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 2,
            "shipping_address": shipping,
            "buyer_notes": "Please gift pack if possible."
        })
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data.get('status'), 'success')
        order = data.get('order')
        self.assertIsNotNone(order)
        self.assertEqual(order['quantity'], 2)
        self.assertEqual(float(order['unit_price']), 1250.00)
        self.assertEqual(float(order['total_amount']), 2500.00)
        self.assertEqual(order['status'], 'placed')
        self.assertEqual(order['shipping_address']['city'], 'Hyderabad')

        # Verify stock was decremented in database (15 - 2 = 13)
        with self.app.app_context():
            prod = db.session.get(Product, self.product1_id)
            self.assertEqual(prod.stock_quantity, 13)

            # Check notification created for artisan A
            notif = Notification.query.filter_by(order_id=order['id'], user_id=self.artisan_a_id).first()
            self.assertIsNotNone(notif)
            self.assertEqual(notif.type, 'new_order')

            # Check status history entry created
            hist = OrderStatusHistory.query.filter_by(order_id=order['id']).first()
            self.assertIsNotNone(hist)
            self.assertEqual(hist.new_status, 'placed')

        # Save order ID for subsequent tests
        self.__class__.created_order_id = order['id']

    def test_02_unauthenticated_request_rejected(self):
        """Unauthenticated requests are rejected with 401."""
        res1 = self.client.post('/api/orders', json={"product_id": self.product1_id, "quantity": 1})
        self.assertEqual(res1.status_code, 401)

        res2 = self.client.get('/api/buyer/orders')
        self.assertEqual(res2.status_code, 401)

        res3 = self.client.get('/api/artisan/orders')
        self.assertEqual(res3.status_code, 401)

    def test_03_invalid_order_input_validation(self):
        """Order input validation catches missing fields, zero/negative quantity, and bad address."""
        # Missing product_id
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={"quantity": 1})
        self.assertEqual(res.status_code, 400)

        # Quantity 0
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 0,
            "shipping_address": {"full_name": "Test"}
        })
        self.assertEqual(res.status_code, 400)

        # Quantity > 100
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 105,
            "shipping_address": {"full_name": "Test"}
        })
        self.assertEqual(res.status_code, 400)

        # Incomplete shipping address
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 1,
            "shipping_address": {"full_name": "Meera"}  # missing phone, street, city, etc.
        })
        self.assertEqual(res.status_code, 400)

    def test_04_stock_validation_insufficient_stock(self):
        """Overselling is prevented when requested quantity exceeds available stock."""
        # Product 2 only has 2 in stock
        res = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product2_id,
            "quantity": 5,
            "shipping_address": {
                "full_name": "Meera Patel",
                "phone": "9876543210",
                "street": "108 Lotus Colony",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(res.status_code, 400)
        data = res.get_json()
        self.assertIn("Insufficient stock", data.get('message', ''))

    def test_05_artisan_cannot_order_own_product(self):
        """Artisan is prevented from purchasing their own craft at both RBAC and service layers."""
        order_payload = {
            "product_id": self.product1_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Self Order",
                "phone": "9876543210",
                "street": "Weaver Lane",
                "city": "Pochampally",
                "state": "Telangana",
                "postal_code": "508284"
            }
        }
        # Route-level RBAC strictly restricts POST /api/orders to buyer role (403 Forbidden)
        res = self.client.post('/api/orders', headers=self.artisan_a_headers, json=order_payload)
        self.assertEqual(res.status_code, 403)

        # Defense-in-depth service guard also rejects self-purchase (400 Bad Request)
        from app.services.order_service import OrderService
        with self.app.app_context():
            svc_res, svc_code = OrderService.create_order(self.artisan_a_id, order_payload)
            self.assertEqual(svc_code, 400)
            self.assertIn("cannot purchase their own products", svc_res.get('message', ''))

    def test_06_price_snapshot_preserved(self):
        """Product base price changes in database do not affect previously confirmed order prices."""
        with self.app.app_context():
            prod = db.session.get(Product, self.product1_id)
            original_price = prod.base_price
            # Simulate artisan raising price later
            prod.base_price = 1999.00
            db.session.commit()

            # Verify order retains original snapshot
            order = db.session.get(Order, self.created_order_id)
            self.assertEqual(float(order.unit_price), 1250.00)
            self.assertEqual(float(order.total_amount), 2500.00)

            # Revert product price
            prod.base_price = original_price
            db.session.commit()

    def test_07_buyer_and_artisan_list_and_isolation(self):
        """Multi-tenant isolation ensures buyers and artisans only access their own orders."""
        # Buyer 1 sees their order
        res1 = self.client.get('/api/buyer/orders', headers=self.buyer1_headers)
        self.assertEqual(res1.status_code, 200)
        orders1 = res1.get_json().get('orders', [])
        self.assertTrue(any(o['id'] == self.created_order_id for o in orders1))

        # Buyer 2 sees empty list
        res2 = self.client.get('/api/buyer/orders', headers=self.buyer2_headers)
        self.assertEqual(res2.status_code, 200)
        orders2 = res2.get_json().get('orders', [])
        self.assertFalse(any(o['id'] == self.created_order_id for o in orders2))

        # Artisan A sees the order
        res3 = self.client.get('/api/artisan/orders', headers=self.artisan_a_headers)
        self.assertEqual(res3.status_code, 200)
        artisan_orders = res3.get_json().get('orders', [])
        self.assertTrue(any(o['id'] == self.created_order_id for o in artisan_orders))

        # Artisan B sees empty list (isolation)
        res4 = self.client.get('/api/artisan/orders', headers=self.artisan_b_headers)
        self.assertEqual(res4.status_code, 200)
        artisan_b_orders = res4.get_json().get('orders', [])
        self.assertFalse(any(o['id'] == self.created_order_id for o in artisan_b_orders))

        # Unauthorized Buyer 2 cannot view order details
        res5 = self.client.get(f'/api/orders/{self.created_order_id}', headers=self.buyer2_headers)
        self.assertEqual(res5.status_code, 403)

    def test_08_artisan_accepts_order(self):
        """Artisan confirms order (placed -> confirmed), generating notification for buyer."""
        res = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "confirmed", "notes": "Handloom weaving in progress."}
        )
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('order', {}).get('status'), 'confirmed')

        # Check buyer received order_confirmed notification
        with self.app.app_context():
            notif = Notification.query.filter_by(
                order_id=self.created_order_id,
                user_id=self.buyer1_id,
                type='order_confirmed'
            ).first()
            self.assertIsNotNone(notif)

    def test_09_artisan_fulfillment_progression_and_validation(self):
        """Order lifecycle progresses smoothly and invalid state jumps are rejected."""
        # Invalid jump: confirmed -> delivered (must go through processing / ready / shipped)
        res_bad = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "delivered"}
        )
        self.assertEqual(res_bad.status_code, 400)

        # Progression: confirmed -> processing
        res1 = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "processing", "notes": "Crafting silk warp and weft."}
        )
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.get_json()['order']['status'], 'processing')

        # Progression: processing -> ready_to_ship
        res2 = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "ready_to_ship", "notes": "Packaged with natural jute box."}
        )
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.get_json()['order']['status'], 'ready_to_ship')

        # Progression: ready_to_ship -> shipped
        res3 = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "shipped", "notes": "Dispatched via India Post Speed Post #IN987654."}
        )
        self.assertEqual(res3.status_code, 200)
        self.assertEqual(res3.get_json()['order']['status'], 'shipped')

        # Progression: shipped -> delivered (can be confirmed by buyer or artisan)
        res4 = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.buyer1_headers,
            json={"status": "delivered", "notes": "Received safely. Beautiful craft!"}
        )
        self.assertEqual(res4.status_code, 200)
        self.assertEqual(res4.get_json()['order']['status'], 'delivered')

    def test_10_terminal_status_cannot_be_modified(self):
        """Delivered orders are terminal and cannot be transitioned further."""
        res = self.client.patch(
            f'/api/orders/{self.created_order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "processing"}
        )
        self.assertEqual(res.status_code, 400)
        self.assertIn("terminal status", res.get_json().get('message', ''))

    def test_11_artisan_rejects_order_restores_stock(self):
        """Artisan rejection returns reserved inventory back to available stock."""
        # 1. Place order for 2 items of product 2 (stock was 2, decrements to 0)
        res_order = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product2_id,
            "quantity": 2,
            "shipping_address": {
                "full_name": "Meera Patel",
                "phone": "9876543210",
                "street": "108 Lotus Colony",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(res_order.status_code, 201)
        order_id = res_order.get_json()['order']['id']

        with self.app.app_context():
            prod = db.session.get(Product, self.product2_id)
            self.assertEqual(prod.stock_quantity, 0)

        # 2. Artisan rejects the order
        res_reject = self.client.patch(
            f'/api/orders/{order_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "rejected", "notes": "Currently out of natural vegetable dye."}
        )
        self.assertEqual(res_reject.status_code, 200)
        self.assertEqual(res_reject.get_json()['order']['status'], 'rejected')

        # 3. Stock restored (0 + 2 = 2)
        with self.app.app_context():
            prod = db.session.get(Product, self.product2_id)
            self.assertEqual(prod.stock_quantity, 2)

            # Buyer notified of rejection
            notif = Notification.query.filter_by(order_id=order_id, user_id=self.buyer1_id, type='order_rejected').first()
            self.assertIsNotNone(notif)

    def test_12_buyer_cancels_order_restores_stock(self):
        """Buyer cancellation restores reserved stock and notifies artisan."""
        # 1. Place order for 1 item of product 1
        with self.app.app_context():
            prod = db.session.get(Product, self.product1_id)
            stock_before = prod.stock_quantity

        res_order = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Meera Patel",
                "phone": "9876543210",
                "street": "108 Lotus Colony",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(res_order.status_code, 201)
        order_id = res_order.get_json()['order']['id']

        with self.app.app_context():
            prod = db.session.get(Product, self.product1_id)
            self.assertEqual(prod.stock_quantity, stock_before - 1)

        # 2. Buyer cancels order
        res_cancel = self.client.post(
            f'/api/orders/{order_id}/cancel',
            headers=self.buyer1_headers,
            json={"notes": "Ordered wrong color by mistake."}
        )
        self.assertEqual(res_cancel.status_code, 200)
        self.assertEqual(res_cancel.get_json()['order']['status'], 'cancelled')

        # 3. Stock restored back to stock_before
        with self.app.app_context():
            prod = db.session.get(Product, self.product1_id)
            self.assertEqual(prod.stock_quantity, stock_before)

            # Artisan notified of cancellation
            notif = Notification.query.filter_by(order_id=order_id, user_id=self.artisan_a_id, type='order_cancelled').first()
            self.assertIsNotNone(notif)

    def test_13_buyer_cannot_cancel_after_processing(self):
        """Buyer cannot cancel once artisan has moved order beyond confirmed into processing."""
        # 1. Place order
        res_order = self.client.post('/api/orders', headers=self.buyer1_headers, json={
            "product_id": self.product1_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Meera Patel",
                "phone": "9876543210",
                "street": "108 Lotus Colony",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        order_id = res_order.get_json()['order']['id']

        # 2. Move to confirmed, then processing
        self.client.patch(f'/api/orders/{order_id}/status', headers=self.artisan_a_headers, json={"status": "confirmed"})
        self.client.patch(f'/api/orders/{order_id}/status', headers=self.artisan_a_headers, json={"status": "processing"})

        # 3. Buyer tries to cancel -> 400
        res_cancel = self.client.post(
            f'/api/orders/{order_id}/cancel',
            headers=self.buyer1_headers,
            json={"notes": "Can I cancel now?"}
        )
        self.assertEqual(res_cancel.status_code, 400)
        self.assertIn("placed or confirmed", res_cancel.get_json().get('message', ''))

    def test_14_order_history_endpoint(self):
        """Order status history provides chronological audit trail with actors and timestamps."""
        res = self.client.get(f'/api/orders/{self.created_order_id}/history', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('status'), 'success')
        history = data.get('history', [])
        # Should have: placed -> confirmed -> processing -> ready_to_ship -> shipped -> delivered (6 transitions)
        self.assertGreaterEqual(len(history), 6)
        statuses = [h['new_status'] for h in history]
        self.assertEqual(statuses[:6], ['placed', 'confirmed', 'processing', 'ready_to_ship', 'shipped', 'delivered'])


if __name__ == '__main__':
    unittest.main()
