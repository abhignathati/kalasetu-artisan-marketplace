"""
Test suite for Milestone 14: Admin Dashboard & Complete Platform Management.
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
from app.models.product import Product, Category
from app.models.order import Order, OrderItem
from app.models.enquiry import BuyerEnquiry
from app.models.admin_audit_log import AdminAuditLog
from app.services.admin_service import AdminService


class Milestone14AdminTests(unittest.TestCase):
    """Test suite for Milestone 14 Platform Administration & Governance."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        cls.suffix = uuid.uuid4().hex[:8]

        # 1. Create Administrator account directly in database (as public registration restricts admin)
        cls.admin_email = f"admin_{cls.suffix}@platform.gov"
        cls.admin_password = "AdminSecure2026!"
        with cls.app.app_context():
            admin = User(
                email=cls.admin_email,
                full_name="Super Admin Officer",
                role="admin",
                preferred_language="en",
                is_active=True
            )
            admin.set_password(cls.admin_password)
            db.session.add(admin)
            db.session.commit()
            cls.admin_id = str(admin.id)

        # Log in as admin to obtain JWT
        res_admin_login = cls.client.post('/api/auth/login', json={
            "email": cls.admin_email,
            "password": cls.admin_password
        })
        login_data = res_admin_login.get_json() or {}
        cls.admin_token = login_data['access_token']
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

        # 2. Register an Artisan
        cls.artisan_email = f"artisan_m14_{cls.suffix}@crafts.org"
        phone_art = f"91{int(cls.suffix, 16) % 100000000:08d}"
        res_art = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_email,
            "password": "Password123!",
            "full_name": "Rameshwar Rao",
            "role": "artisan",
            "phone_number": phone_art
        })
        art_data = res_art.get_json() or {}
        cls.artisan_id = art_data['user']['id']
        cls.artisan_token = art_data['access_token']
        cls.artisan_headers = {"Authorization": f"Bearer {cls.artisan_token}"}

        # Setup artisan profile
        with cls.app.app_context():
            profile = ArtisanProfile.query.filter_by(user_id=cls.artisan_id).first()
            if profile:
                profile.craft_type = "Bidriware Metalwork"
                profile.craft_category = "Metalcraft"
                profile.state = "Karnataka"
                profile.district = "Bidar"
                profile.verification_status = "unverified"
                db.session.commit()

        # 3. Register a Buyer
        cls.buyer_email = f"buyer_m14_{cls.suffix}@buyers.org"
        phone_buy = f"92{int(cls.suffix, 16) % 100000000:08d}"
        res_buy = cls.client.post('/api/auth/register', json={
            "email": cls.buyer_email,
            "password": "Password123!",
            "full_name": "Anita Sharma",
            "role": "buyer",
            "phone_number": phone_buy
        })
        buy_data = res_buy.get_json() or {}
        cls.buyer_id = buy_data['user']['id']
        cls.buyer_token = buy_data['access_token']
        cls.buyer_headers = {"Authorization": f"Bearer {cls.buyer_token}"}

        # 4. Create a test product
        with cls.app.app_context():
            cat = Category.query.first()
            if not cat:
                cat = Category(name=f"Craft_{cls.suffix}", description="Test Craft")
                db.session.add(cat)
                db.session.commit()
            cls.cat_id = cat.id

            prod = Product(
                artisan_id=cls.artisan_id,
                category_id=cat.id,
                title=f"Bidri Silver Vase {cls.suffix}",
                description="Fine silver inlay work on blackened zinc alloy.",
                story="Crafted with traditional Bidri soil from Bidar Fort.",
                base_price=3500.00,
                status="listed",
                stock_quantity=5
            )
            db.session.add(prod)
            db.session.commit()
            cls.product_id = str(prod.id)

            # Create a test order
            order = Order(
                buyer_id=cls.buyer_id,
                artisan_id=cls.artisan_id,
                product_id=prod.id,
                quantity=1,
                unit_price=3500.00,
                total_amount=3500.00,
                status="placed",
                shipping_address={"city": "Bengaluru", "pincode": "560001"}
            )
            db.session.add(order)
            db.session.flush()

            item = OrderItem(
                order_id=order.id,
                product_id=prod.id,
                quantity=1,
                unit_price=3500.00,
                total_price=3500.00
            )
            db.session.add(item)
            db.session.commit()
            cls.order_id = str(order.id)

            # Create a test enquiry
            enquiry = BuyerEnquiry(
                buyer_id=cls.buyer_id,
                artisan_id=cls.artisan_id,
                product_id=prod.id,
                subject=f"Inquiry about Vase {cls.suffix}",
                message="Can you customize this with floral silver borders?",
                buyer_name="Anita Sharma",
                buyer_email=cls.buyer_email,
                status="new"
            )
            db.session.add(enquiry)
            db.session.commit()
            cls.enquiry_id = str(enquiry.id)

    # =========================================================
    # PART 1: Admin Authentication & RBAC
    # =========================================================
    def test_01_admin_access_allowed(self):
        """Admin with valid JWT can access admin dashboard."""
        res = self.client.get('/api/admin/dashboard', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data.get('status'), 'success')
        self.assertIn('stats', data)

    def test_02_unauthenticated_request_rejected(self):
        """Request without token returns 401 Unauthorized."""
        res = self.client.get('/api/admin/dashboard')
        self.assertEqual(res.status_code, 401)

    def test_03_buyer_role_forbidden(self):
        """Buyer accessing admin routes is rejected with 403 Forbidden."""
        res = self.client.get('/api/admin/dashboard', headers=self.buyer_headers)
        self.assertEqual(res.status_code, 403)
        data = res.get_json()
        self.assertEqual(data.get('error'), 'Forbidden')

    def test_04_artisan_role_forbidden(self):
        """Artisan accessing admin routes is rejected with 403 Forbidden."""
        res = self.client.get('/api/admin/dashboard', headers=self.artisan_headers)
        self.assertEqual(res.status_code, 403)
        data = res.get_json()
        self.assertEqual(data.get('error'), 'Forbidden')

    # =========================================================
    # PART 2: Admin Dashboard Statistics & Activity
    # =========================================================
    def test_05_dashboard_statistics_structure(self):
        """Dashboard statistics aggregate real database records correctly."""
        res = self.client.get('/api/admin/dashboard', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        stats = res.get_json()['stats']

        # Verify key top-level keys
        self.assertIn('users', stats)
        self.assertIn('artisans', stats)
        self.assertIn('products', stats)
        self.assertIn('orders', stats)
        self.assertIn('enquiries', stats)

        # Check values are integers/floats
        self.assertGreaterEqual(stats['users']['total'], 3)
        self.assertGreaterEqual(stats['products']['total'], 1)
        self.assertGreaterEqual(stats['orders']['total'], 1)
        self.assertGreaterEqual(stats['orders']['gmv'], 3500.0)

    def test_06_recent_activity(self):
        """Recent activity retrieves recent registrations, products, orders, and inquiries."""
        res = self.client.get('/api/admin/activity?limit=5', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        act = res.get_json()['activity']

        self.assertIn('recent_users', act)
        self.assertIn('recent_products', act)
        self.assertIn('recent_orders', act)
        self.assertIn('recent_enquiries', act)
        self.assertGreaterEqual(len(act['recent_users']), 1)

    # =========================================================
    # PART 3: User Management & Account Deactivation
    # =========================================================
    def test_07_get_users_list_and_search(self):
        """Admin can list and search users by name or role."""
        res = self.client.get(f'/api/admin/users?search={self.suffix}', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('users', data)
        self.assertGreaterEqual(data['total'], 1)

        # Passwords must NEVER be exposed
        for u in data['users']:
            self.assertNotIn('password_hash', u)
            self.assertNotIn('password', u)

    def test_08_get_user_details(self):
        """Admin can get full user details without exposing passwords."""
        res = self.client.get(f'/api/admin/users/{self.artisan_id}', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        user = res.get_json()['user']
        self.assertEqual(user['role'], 'artisan')
        self.assertIn('product_count', user)
        self.assertNotIn('password_hash', user)

    def test_09_prevent_admin_self_deactivation(self):
        """Admin cannot deactivate their own account (sole admin lockout protection)."""
        res = self.client.patch(f'/api/admin/users/{self.admin_id}/status', headers=self.admin_headers, json={
            "is_active": False,
            "notes": "Testing self lockout"
        })
        self.assertEqual(res.status_code, 400)
        self.assertIn("Administrators cannot deactivate their own account", res.get_json()['message'])

    def test_10_deactivate_and_reactivate_user(self):
        """Admin can toggle user active status and deactivated user cannot log in."""
        # 1. Deactivate buyer
        res_deact = self.client.patch(f'/api/admin/users/{self.buyer_id}/status', headers=self.admin_headers, json={
            "is_active": False,
            "notes": "Account under investigation"
        })
        self.assertEqual(res_deact.status_code, 200)
        self.assertFalse(res_deact.get_json()['user']['is_active'])

        # 2. Deactivated buyer cannot log in
        res_login = self.client.post('/api/auth/login', json={
            "email": self.buyer_email,
            "password": "Password123!"
        })
        self.assertEqual(res_login.status_code, 403)

        # 3. Reactivate buyer
        res_react = self.client.patch(f'/api/admin/users/{self.buyer_id}/status', headers=self.admin_headers, json={
            "is_active": True,
            "notes": "Cleared"
        })
        self.assertEqual(res_react.status_code, 200)
        self.assertTrue(res_react.get_json()['user']['is_active'])

        # 4. Reactivated buyer can log in again
        res_login_ok = self.client.post('/api/auth/login', json={
            "email": self.buyer_email,
            "password": "Password123!"
        })
        self.assertEqual(res_login_ok.status_code, 200)

    # =========================================================
    # PART 4: Artisan Management & Verification
    # =========================================================
    def test_11_get_artisans_filter(self):
        """Admin can filter artisans by state, craft category, or verification status."""
        res = self.client.get('/api/admin/artisans?state=Karnataka', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('artisans', data)
        self.assertGreaterEqual(data['total'], 1)

    def test_12_get_artisan_details(self):
        """Admin can fetch complete artisan details and product catalog metrics."""
        res = self.client.get(f'/api/admin/artisans/{self.artisan_id}', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        artisan_data = res.get_json()['artisan']
        self.assertIn('profile', artisan_data)
        self.assertIn('stats', artisan_data)
        self.assertIn('products', artisan_data)

    def test_13_update_artisan_verification(self):
        """Admin can approve/verify an artisan with moderation notes."""
        res = self.client.patch(f'/api/admin/artisans/{self.artisan_id}/verification', headers=self.admin_headers, json={
            "verification_status": "verified",
            "moderation_notes": "State handicrafts award certificate verified."
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')

        # Check updated status on artisan profile
        res_art = self.client.get(f'/api/admin/artisans/{self.artisan_id}', headers=self.admin_headers)
        self.assertEqual(res_art.get_json()['artisan']['profile']['verification_status'], 'verified')

    # =========================================================
    # PART 5: Product & Catalog Moderation
    # =========================================================
    def test_14_get_products_list(self):
        """Admin can list products with status and search filters."""
        res = self.client.get(f'/api/admin/products?search={self.suffix}', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('products', data)
        self.assertGreaterEqual(data['total'], 1)

    def test_15_moderate_product(self):
        """Admin can moderate product status and add moderation notes."""
        res = self.client.patch(f'/api/admin/products/{self.product_id}/moderation', headers=self.admin_headers, json={
            "status": "flagged",
            "moderation_notes": "Image resolution requires inspection before promotion."
        })
        self.assertEqual(res.status_code, 200)
        prod = res.get_json()['product']
        self.assertEqual(prod['status'], 'flagged')
        self.assertEqual(prod['moderation_notes'], "Image resolution requires inspection before promotion.")

        # Re-approve product
        res_approve = self.client.patch(f'/api/admin/products/{self.product_id}/moderation', headers=self.admin_headers, json={
            "status": "listed",
            "moderation_notes": "Quality approved."
        })
        self.assertEqual(res_approve.status_code, 200)

    # =========================================================
    # PART 6: Order Management & Intervention
    # =========================================================
    def test_16_get_orders_and_details(self):
        """Admin can list orders and inspect detailed order items."""
        res = self.client.get('/api/admin/orders', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('orders', data)

        res_det = self.client.get(f'/api/admin/orders/{self.order_id}', headers=self.admin_headers)
        self.assertEqual(res_det.status_code, 200)
        order_det = res_det.get_json()['order']
        self.assertIn('items', order_det)
        self.assertIn('status_history', order_det)

    def test_17_admin_update_order_status(self):
        """Admin can intervene and update order status with administrative notes."""
        res = self.client.patch(f'/api/admin/orders/{self.order_id}/status', headers=self.admin_headers, json={
            "new_status": "confirmed",
            "admin_notes": "Manual administrative confirmation per artisan request"
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['order']['status'], 'confirmed')

    # =========================================================
    # PART 7: Enquiry Oversight
    # =========================================================
    def test_18_get_enquiries_oversight(self):
        """Admin can oversee enquiries without exposing private messages in list views."""
        res = self.client.get('/api/admin/enquiries', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('enquiries', data)
        self.assertGreaterEqual(data['total'], 1)

        # Message count is provided safely
        first_enq = data['enquiries'][0]
        self.assertIn('message_count', first_enq)

    # =========================================================
    # PART 8: Platform Analytics
    # =========================================================
    def test_19_platform_analytics(self):
        """Aggregated analytics compute distribution across roles, categories, orders, and enquiries."""
        res = self.client.get('/api/admin/analytics', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        an = res.get_json()['analytics']

        self.assertIn('role_distribution', an)
        self.assertIn('category_distribution', an)
        self.assertIn('order_metrics', an)
        self.assertIn('artisan_verification_distribution', an)
        self.assertIn('enquiry_stats', an)

    # =========================================================
    # PART 9: Administrative Audit Logs
    # =========================================================
    def test_20_audit_logging_and_retrieval(self):
        """Administrative interventions generate audit log records that can be queried."""
        res = self.client.get('/api/admin/audit-logs', headers=self.admin_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('logs', data)
        self.assertGreaterEqual(data['total'], 1)

        # Verify audit log structure
        first_log = data['logs'][0]
        self.assertIn('action_type', first_log)
        self.assertIn('target_entity_type', first_log)
        self.assertIn('admin_name', first_log)

    # =========================================================
    # PART 10: Admin Stabilization Fixes (Pagination, Guest Search, Timeframe, Admin Protection)
    # =========================================================
    def test_21_invalid_pagination_parameters_handled_gracefully(self):
        """Non-integer or negative page/per_page parameters do not raise 500 errors."""
        endpoints = [
            '/api/admin/users',
            '/api/admin/artisans',
            '/api/admin/products',
            '/api/admin/orders',
            '/api/admin/enquiries',
            '/api/admin/audit-logs',
        ]
        for ep in endpoints:
            res = self.client.get(f"{ep}?page=notanint&per_page=xyz", headers=self.admin_headers)
            self.assertEqual(res.status_code, 200, f"Invalid pagination crashed {ep}")
            data = res.get_json()
            self.assertEqual(data.get('page'), 1)
            self.assertEqual(data.get('per_page'), 20)

    def test_22_guest_enquiry_preserved_in_search_and_counts(self):
        """Guest enquiries (buyer_id=None) are preserved on search and real enquiry statuses are counted."""
        guest_tag = f"GuestVisitor_{self.suffix}"
        with self.app.app_context():
            guest_enq = BuyerEnquiry(
                buyer_id=None,
                artisan_id=self.artisan_id,
                product_id=self.product_id,
                subject=f"Custom order {guest_tag}",
                message="Interested in bulk gift order.",
                buyer_name=guest_tag,
                buyer_email=f"guest_{self.suffix}@example.com",
                status="pending"
            )
            responded_enq = BuyerEnquiry(
                buyer_id=self.buyer_id,
                artisan_id=self.artisan_id,
                product_id=self.product_id,
                subject=f"Responded {self.suffix}",
                message="Checking delivery timeline.",
                buyer_name="Anita Sharma",
                buyer_email=self.buyer_email,
                status="responded"
            )
            db.session.add_all([guest_enq, responded_enq])
            db.session.commit()

        res_search = self.client.get(f'/api/admin/enquiries?search={guest_tag}', headers=self.admin_headers)
        self.assertEqual(res_search.status_code, 200)
        search_data = res_search.get_json()
        self.assertGreaterEqual(search_data['total'], 1)
        self.assertTrue(any(guest_tag in (e.get('buyer_name') or '') for e in search_data['enquiries']))

        res_pending = self.client.get('/api/admin/enquiries?status=pending', headers=self.admin_headers)
        self.assertEqual(res_pending.status_code, 200)
        self.assertGreaterEqual(res_pending.get_json()['total'], 1)

        res_dash = self.client.get('/api/admin/dashboard', headers=self.admin_headers)
        self.assertEqual(res_dash.status_code, 200)
        enq_stats = res_dash.get_json()['stats']['enquiries']
        self.assertGreaterEqual(enq_stats['open'], 1)
        self.assertGreaterEqual(enq_stats['resolved'], 1)

    def test_23_analytics_timeframe_filtering(self):
        """Analytics endpoint respects 7d/30d/90d/all timeframe query parameters."""
        for tf in ('all', '7d', '30d', '90d'):
            res = self.client.get(f'/api/admin/analytics?timeframe={tf}', headers=self.admin_headers)
            self.assertEqual(res.status_code, 200)
            an = res.get_json()['analytics']
            self.assertEqual(an.get('timeframe'), tf)
            self.assertIn('enquiry_stats', an)

    def test_24_prevent_other_admin_deactivation(self):
        """An administrator cannot deactivate another administrator account via user moderation."""
        with self.app.app_context():
            other_admin = User(
                email=f"admin_peer_{self.suffix}@platform.gov",
                full_name="Peer Admin Officer",
                role="admin",
                preferred_language="en",
                is_active=True
            )
            other_admin.set_password("PeerAdmin2026!")
            db.session.add(other_admin)
            db.session.commit()
            other_admin_id = str(other_admin.id)

        res = self.client.patch(f'/api/admin/users/{other_admin_id}/status', headers=self.admin_headers, json={
            "is_active": False,
            "notes": "Unauthorized peer deactivation test"
        })
        self.assertEqual(res.status_code, 403)
        self.assertIn("Administrator accounts cannot be deactivated", res.get_json().get('message', ''))


if __name__ == '__main__':
    unittest.main()
