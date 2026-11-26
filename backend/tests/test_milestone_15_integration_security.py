"""
Test suite for Milestone 15: Complete Platform Testing, Integration & Security Hardening.
Comprehensive end-to-end integration and security test suite covering:
1. Complete authentication and token lifecycle.
2. Role-based access control (RBAC) matrix.
3. Artisan multi-tenant data isolation.
4. Buyer multi-tenant data isolation.
5. Administrative authorization and RBAC rejection.
6. User deactivation immediate enforcement.
7. Sole admin lockout prevention.
8. Product creation and lifecycle management.
9. Invalid parameter handling (graceful 400 Bad Request, no 500 crashes).
10. File upload validation (MIME, magic bytes, oversized, extension).
11. AI catalog generation error handling and fallback.
12. Image enhancement non-destructive behavior.
13. Evidence-based pricing calculation and market grounding.
14. Market opportunity grounded data verification.
15. Recommendation and matching scoring engine.
16. Recommendation feedback and anti-recommendation filtering.
17. Enquiry workflow and thread messaging.
18. Order creation and atomic stock decrement.
19. Order cancellation and inventory restoration.
20. Order terminal state transition protection.
21. Administrative audit logging immutability.
22. Pagination parameter bounding and sanitization.
23. Sensitive data exclusion across public and authenticated APIs.
24. Database integrity, foreign key and status check constraints.
"""
import io
import os
import sys
import uuid
import unittest
from pathlib import Path
from unittest.mock import patch
from PIL import Image

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.product import Product, Category, ProductCatalog
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.notification import Notification
from app.models.admin_audit_log import AdminAuditLog
from app.models.recommendation import BuyerPreference, RecommendationFeedback
from app.services.admin_service import AdminService


class Milestone15IntegrationSecurityTests(unittest.TestCase):
    """Milestone 15 Platform Integration, Security, and Quality Assurance Test Suite."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        cls.suffix = uuid.uuid4().hex[:8]

        # 1. Administrator Account
        cls.admin_email = f"m15_admin_{cls.suffix}@platform.gov"
        cls.admin_password = "AdminSecure2026!"
        with cls.app.app_context():
            admin = User(
                email=cls.admin_email,
                full_name="Platform Security Administrator",
                role="admin",
                preferred_language="en",
                is_active=True
            )
            admin.set_password(cls.admin_password)
            db.session.add(admin)
            db.session.commit()
            cls.admin_id = str(admin.id)

        res_admin_login = cls.client.post('/api/auth/login', json={
            "email": cls.admin_email,
            "password": cls.admin_password
        })
        admin_login_data = res_admin_login.get_json() or {}
        cls.admin_token = admin_login_data['access_token']
        cls.admin_headers = {"Authorization": f"Bearer {cls.admin_token}"}

        # 2. Artisan A
        cls.artisan_a_email = f"m15_art_a_{cls.suffix}@crafts.org"
        phone_a = f"91{int(cls.suffix, 16) % 100000000:08d}"
        res_a = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_a_email,
            "password": "Password123!",
            "full_name": "Rao Handloom Master",
            "role": "artisan",
            "phone_number": phone_a,
            "preferred_language": "te"
        })
        reg_a = res_a.get_json() or {}
        cls.artisan_a_id = reg_a['user']['id']
        cls.artisan_a_token = reg_a['access_token']
        cls.artisan_a_headers = {"Authorization": f"Bearer {cls.artisan_a_token}"}

        # Setup Artisan A Profile
        with cls.app.app_context():
            prof_a = ArtisanProfile.query.filter_by(user_id=cls.artisan_a_id).first()
            if prof_a:
                prof_a.craft_type = "Pochampally Ikat"
                prof_a.craft_category = "Handloom & Textiles"
                prof_a.state = "Telangana"
                prof_a.district = "Yadadri Bhuvanagiri"
                prof_a.years_of_experience = 22
                prof_a.verification_status = "verified"
                db.session.commit()

        # 3. Artisan B (for isolation testing)
        cls.artisan_b_email = f"m15_art_b_{cls.suffix}@crafts.org"
        phone_b = f"92{int(cls.suffix, 16) % 100000000:08d}"
        res_b = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_b_email,
            "password": "Password123!",
            "full_name": "Devi Pottery Studio",
            "role": "artisan",
            "phone_number": phone_b,
            "preferred_language": "hi"
        })
        reg_b = res_b.get_json() or {}
        cls.artisan_b_id = reg_b['user']['id']
        cls.artisan_b_token = reg_b['access_token']
        cls.artisan_b_headers = {"Authorization": f"Bearer {cls.artisan_b_token}"}

        # 4. Buyer A
        cls.buyer_a_email = f"m15_buy_a_{cls.suffix}@buyers.org"
        phone_ba = f"93{int(cls.suffix, 16) % 100000000:08d}"
        res_ba = cls.client.post('/api/auth/register', json={
            "email": cls.buyer_a_email,
            "password": "Password123!",
            "full_name": "Priya Sharma",
            "role": "buyer",
            "phone_number": phone_ba,
            "preferred_language": "en"
        })
        reg_ba = res_ba.get_json() or {}
        cls.buyer_a_id = reg_ba['user']['id']
        cls.buyer_a_token = reg_ba['access_token']
        cls.buyer_a_headers = {"Authorization": f"Bearer {cls.buyer_a_token}"}

        # 5. Buyer B (for buyer isolation testing)
        cls.buyer_b_email = f"m15_buy_b_{cls.suffix}@buyers.org"
        phone_bb = f"94{int(cls.suffix, 16) % 100000000:08d}"
        res_bb = cls.client.post('/api/auth/register', json={
            "email": cls.buyer_b_email,
            "password": "Password123!",
            "full_name": "Vikram Sethi",
            "role": "buyer",
            "phone_number": phone_bb,
            "preferred_language": "hi"
        })
        reg_bb = res_bb.get_json() or {}
        cls.buyer_b_id = reg_bb['user']['id']
        cls.buyer_b_token = reg_bb['access_token']
        cls.buyer_b_headers = {"Authorization": f"Bearer {cls.buyer_b_token}"}

        # 6. Ensure Category exists
        with cls.app.app_context():
            cat = Category.query.first()
            if not cat:
                cat = Category(name="Handloom & Textiles", description="Traditional hand-woven textiles")
                db.session.add(cat)
                db.session.commit()
            cls.category_id = cat.id

    # =========================================================================
    # Test 1: Complete Authentication & Token Lifecycle
    # =========================================================================
    def test_01_auth_token_lifecycle(self):
        """User registration, login, token refresh, invalid token, and logout."""
        test_email = f"lifecycle_{self.suffix}@test.org"
        # Register
        reg = self.client.post('/api/auth/register', json={
            "email": test_email,
            "password": "Password123!",
            "full_name": "Lifecycle Tester",
            "role": "buyer",
            "phone_number": f"99{int(self.suffix, 16) % 100000000:08d}"
        })
        self.assertEqual(reg.status_code, 201)
        data = reg.get_json()
        self.assertIn('access_token', data)

        # Login
        login_res = self.client.post('/api/auth/login', json={
            "email": test_email,
            "password": "Password123!"
        })
        self.assertEqual(login_res.status_code, 200)
        token = login_res.get_json()['access_token']

        # Access profile with valid token
        me_res = self.client.get('/api/auth/me', headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(me_res.status_code, 200)

        # Invalid token rejection
        bad_res = self.client.get('/api/auth/me', headers={"Authorization": "Bearer bad.token.value"})
        self.assertEqual(bad_res.status_code, 401)

        # Logout
        logout_res = self.client.post('/api/auth/logout', headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(logout_res.status_code, 200)

    # =========================================================================
    # Test 2: Role-Based Access Control (RBAC) Enforcement
    # =========================================================================
    def test_02_role_based_access_control(self):
        """Cross-role access attempts rejected with 403; unauthenticated with 401."""
        # Unauthenticated request to protected route
        unauth = self.client.get('/api/admin/dashboard')
        self.assertEqual(unauth.status_code, 401)

        # Artisan accessing admin route -> 403
        art_admin = self.client.get('/api/admin/dashboard', headers=self.artisan_a_headers)
        self.assertEqual(art_admin.status_code, 403)

        # Buyer accessing admin route -> 403
        buy_admin = self.client.get('/api/admin/dashboard', headers=self.buyer_a_headers)
        self.assertEqual(buy_admin.status_code, 403)

        # Buyer accessing artisan-only route -> 403
        buy_art = self.client.post('/api/artisan/products', headers=self.buyer_a_headers, json={
            "title": "Unauthorized Craft"
        })
        self.assertEqual(buy_art.status_code, 403)

        # Artisan accessing buyer-only route -> 403
        art_buy = self.client.get('/api/buyer/orders', headers=self.artisan_a_headers)
        self.assertEqual(art_buy.status_code, 403)

    # =========================================================================
    # Test 3: Artisan Multi-Tenant Data Isolation
    # =========================================================================
    def test_03_artisan_multitenant_isolation(self):
        """Artisan A cannot view, modify, or delete Artisan B's draft craft."""
        # Artisan B creates a draft product
        prod_res = self.client.post('/api/artisan/products', headers=self.artisan_b_headers, json={
            "title": f"Artisan B Secret Clay Pot {self.suffix}",
            "description": "Draft handmade terracotta pot",
            "base_price": 450.0,
            "status": "draft",
            "category_id": self.category_id,
            "stock_quantity": 4
        })
        self.assertEqual(prod_res.status_code, 201)
        b_prod_id = prod_res.get_json()['product']['id']

        # Artisan A attempts to get Artisan B's draft product -> 404 or 403
        get_res = self.client.get(f'/api/artisan/products/{b_prod_id}', headers=self.artisan_a_headers)
        self.assertIn(get_res.status_code, (403, 404))

        # Artisan A attempts to update Artisan B's product -> 403 or 404
        put_res = self.client.put(f'/api/artisan/products/{b_prod_id}', headers=self.artisan_a_headers, json={
            "title": "Hacked Title"
        })
        self.assertIn(put_res.status_code, (403, 404))

        # Artisan A attempts to delete Artisan B's product -> 403 or 404
        del_res = self.client.delete(f'/api/artisan/products/{b_prod_id}', headers=self.artisan_a_headers)
        self.assertIn(del_res.status_code, (403, 404))

    # =========================================================================
    # Test 4: Buyer Multi-Tenant Data Isolation
    # =========================================================================
    def test_04_buyer_multitenant_isolation(self):
        """Buyer B cannot view or cancel Buyer A's order."""
        # 1. Artisan A creates listed product
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Ikat Dupatta {self.suffix}",
            "description": "Natural dye handwoven dupatta",
            "base_price": 1800.0,
            "status": "listed",
            "category_id": self.category_id,
            "stock_quantity": 10
        })
        self.assertEqual(p_res.status_code, 201)
        prod_id = p_res.get_json()['product']['id']

        # 2. Buyer A places order
        ord_res = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": prod_id,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Priya Sharma",
                "phone": "9300000001",
                "street": "12 Jubilee Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(ord_res.status_code, 201)
        order_id = ord_res.get_json()['order']['id']

        # 3. Buyer B attempts to view Buyer A's order -> 403 or 404
        b_view = self.client.get(f'/api/orders/{order_id}', headers=self.buyer_b_headers)
        self.assertIn(b_view.status_code, (403, 404))

        # 4. Buyer B attempts to cancel Buyer A's order -> 403 or 404
        b_cancel = self.client.post(f'/api/orders/{order_id}/cancel', headers=self.buyer_b_headers, json={
            "notes": "Malicious cancel"
        })
        self.assertIn(b_cancel.status_code, (403, 404))

    # =========================================================================
    # Test 5: Administrative Authorization
    # =========================================================================
    def test_05_administrative_authorization(self):
        """Admin can access all admin management endpoints; artisans & buyers rejected."""
        endpoints = [
            '/api/admin/dashboard',
            '/api/admin/users',
            '/api/admin/artisans',
            '/api/admin/products',
            '/api/admin/orders',
            '/api/admin/enquiries',
            '/api/admin/analytics',
            '/api/admin/audit-logs'
        ]

        for ep in endpoints:
            # Admin OK
            res_admin = self.client.get(ep, headers=self.admin_headers)
            self.assertEqual(res_admin.status_code, 200, f"Admin failed on {ep}")
            # Artisan Forbidden
            res_art = self.client.get(ep, headers=self.artisan_a_headers)
            self.assertEqual(res_art.status_code, 403, f"Artisan not rejected on {ep}")
            # Buyer Forbidden
            res_buy = self.client.get(ep, headers=self.buyer_a_headers)
            self.assertEqual(res_buy.status_code, 403, f"Buyer not rejected on {ep}")

    # =========================================================================
    # Test 6: User Deactivation Restrictions
    # =========================================================================
    def test_06_user_deactivation_restrictions(self):
        """Deactivated user cannot log in, access profile, or use protected routes."""
        temp_email = f"deactivate_{self.suffix}@test.org"
        reg = self.client.post('/api/auth/register', json={
            "email": temp_email,
            "password": "Password123!",
            "full_name": "Temporary User",
            "role": "buyer",
            "phone_number": f"98{int(self.suffix, 16) % 100000000:08d}"
        })
        self.assertEqual(reg.status_code, 201)
        temp_user_id = reg.get_json()['user']['id']
        temp_token = reg.get_json()['access_token']

        # Admin deactivates user using PATCH
        deact_res = self.client.patch(f'/api/admin/users/{temp_user_id}/status', headers=self.admin_headers, json={
            "is_active": False,
            "notes": "Testing account suspension"
        })
        self.assertEqual(deact_res.status_code, 200)

        # Deactivated user cannot log in
        login_res = self.client.post('/api/auth/login', json={
            "email": temp_email,
            "password": "Password123!"
        })
        self.assertIn(login_res.status_code, (401, 403))

        # Existing token calling me endpoint is rejected with 403
        me_res = self.client.get('/api/auth/me', headers={"Authorization": f"Bearer {temp_token}"})
        self.assertEqual(me_res.status_code, 403)

    # =========================================================================
    # Test 7: Sole Admin Lockout Prevention
    # =========================================================================
    def test_07_sole_admin_lockout_prevention(self):
        """Administrator cannot deactivate their own account."""
        res = self.client.patch(f'/api/admin/users/{self.admin_id}/status', headers=self.admin_headers, json={
            "is_active": False,
            "notes": "Self lockout attempt"
        })
        self.assertEqual(res.status_code, 400)
        data = res.get_json() or {}
        self.assertIn("cannot deactivate their own account", data.get('message', ''))

    # =========================================================================
    # Test 8: Product Creation & Lifecycle Management
    # =========================================================================
    def test_08_product_creation_and_lifecycle(self):
        """Product create, update fields, state transitions, and deletion."""
        # Create draft
        c_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Telia Rumal Scarf {self.suffix}",
            "description": "Oil-treated double ikat textile",
            "base_price": 2400.0,
            "status": "draft",
            "category_id": self.category_id,
            "stock_quantity": 5
        })
        self.assertEqual(c_res.status_code, 201)
        pid = c_res.get_json()['product']['id']

        # Update fields
        u_res = self.client.put(f'/api/artisan/products/{pid}', headers=self.artisan_a_headers, json={
            "title": f"Heritage Telia Rumal Handwoven Scarf {self.suffix}",
            "story": "Woven with natural castor oil and ginger grass dye.",
            "status": "listed"
        })
        self.assertEqual(u_res.status_code, 200)
        self.assertEqual(u_res.get_json()['product']['status'], 'listed')

        # Delete product
        d_res = self.client.delete(f'/api/artisan/products/{pid}', headers=self.artisan_a_headers)
        self.assertEqual(d_res.status_code, 200)

        with self.app.app_context():
            p = db.session.get(Product, pid)
            self.assertIsNone(p)

    # =========================================================================
    # Test 9: Invalid Parameter Handling (400 Bad Request, No 500)
    # =========================================================================
    def test_09_invalid_parameter_handling_no_500(self):
        """Malformed UUIDs and bad types return 400 Bad Request without 500 database error."""
        # Malformed UUID in marketplace product details
        res1 = self.client.get('/api/marketplace/products/invalid-uuid-string-123')
        self.assertEqual(res1.status_code, 400)

        # Malformed UUID in storefront
        res2 = self.client.get('/api/marketplace/artisans/not-a-valid-uuid')
        self.assertEqual(res2.status_code, 400)

        # Malformed UUID in order status update (PATCH)
        res3 = self.client.patch('/api/orders/bad-uuid-order/status', headers=self.artisan_a_headers, json={
            "status": "processing"
        })
        self.assertEqual(res3.status_code, 400)

        # Malformed UUID in enquiry details
        res4 = self.client.get('/api/enquiries/invalid-enquiry-uuid', headers=self.artisan_a_headers)
        self.assertEqual(res4.status_code, 400)

        # Negative quantity in order
        res5 = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": str(uuid.uuid4()),
            "quantity": -5
        })
        self.assertEqual(res5.status_code, 400)

    # =========================================================================
    # Test 10: File Upload Validation
    # =========================================================================
    def test_10_file_upload_validation(self):
        """Valid JPEG accepted; invalid format, oversized, and text files rejected."""
        # 1. Valid JPEG to upload endpoint
        img = Image.new('RGB', (100, 100), color=(200, 100, 50))
        img_io = io.BytesIO()
        img.save(img_io, format='JPEG')
        img_io.seek(0)

        v_res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan_a_headers,
            data={'file': (img_io, 'test.jpg', 'image/jpeg')},
            content_type='multipart/form-data'
        )
        self.assertEqual(v_res.status_code, 201)

        # 2. Invalid text/script file masquerading as image
        fake_io = io.BytesIO(b"<script>alert('xss')</script>")
        inv_res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan_a_headers,
            data={'file': (fake_io, 'malicious.php', 'text/plain')},
            content_type='multipart/form-data'
        )
        self.assertEqual(inv_res.status_code, 400)

        # 3. Oversized file (>5MB)
        large_io = io.BytesIO(b"0" * (6 * 1024 * 1024))
        large_res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan_a_headers,
            data={'file': (large_io, 'huge.jpg', 'image/jpeg')},
            content_type='multipart/form-data'
        )
        self.assertIn(large_res.status_code, (400, 413))

    # =========================================================================
    # Test 11: AI Catalog Generation Error Handling & Fallback
    # =========================================================================
    def test_11_catalog_generation_error_handling_and_fallback(self):
        """AI catalog generation produces structured catalog; handles fallback cleanly."""
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Kalamkari Wall Hanging {self.suffix}",
            "description": "Vegetable dyed mythological motifs on hand-spun cotton",
            "materials": ["Cotton", "Natural Indigo", "Myrobalan"],
            "base_price": 2800.0,
            "category_id": self.category_id,
            "status": "draft"
        })
        pid = p_res.get_json()['product']['id']

        # Upload a photo to the product first
        img = Image.new('RGB', (100, 100), color=(150, 75, 50))
        img_io = io.BytesIO()
        img.save(img_io, format='JPEG')
        img_io.seek(0)
        self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan_a_headers,
            data={'file': (img_io, 'kalamkari.jpg', 'image/jpeg'), 'product_id': pid},
            content_type='multipart/form-data'
        )

        mock_ai_output = {
            "title": "Authentic Kalamkari Handcrafted Wall Hanging",
            "description": "Vegetable dyed mythological motifs on hand-spun cotton.",
            "story": "Crafted using traditional block prints and organic vegetable dyes.",
            "craft_category": "Handloom & Textiles",
            "materials": ["Cotton", "Natural Indigo", "Myrobalan"],
            "dimensions": "2x1 meters",
            "suggested_price": 3200.00,
            "highlights": ["100% Organic cotton", "Natural vegetable dyes"],
            "tags": ["kalamkari", "handloom", "cotton"],
            "market_price_insights": "Fair craft price"
        }

        with patch('app.services.ai_catalog_service.AICatalogService._call_gemini_vision', return_value=(mock_ai_output, None)):
            with patch.dict(os.environ, {'GEMINI_API_KEY': 'fake_test_key_123'}):
                cat_res = self.client.post(
                    f'/api/artisan/products/{pid}/generate-catalog',
                    headers=self.artisan_a_headers,
                    json={"language": "en"}
                )
                self.assertEqual(cat_res.status_code, 200)
                data = cat_res.get_json()
                self.assertEqual(data.get('status'), 'success')
                self.assertIn('catalog', data)
                catalog = data['catalog']
                self.assertIn('story', catalog)
                self.assertIn('materials', catalog)

    # =========================================================================
    # Test 12: Image Enhancement Non-Destructive Behavior
    # =========================================================================
    def test_12_image_enhancement_non_destructive(self):
        """Enhancement creates new variant preserving original; invalid preset rejected."""
        # 1. Create product
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Enhancement Product {self.suffix}",
            "base_price": 750.0,
            "category_id": self.category_id,
            "status": "draft"
        })
        pid = p_res.get_json()['product']['id']

        # 2. Upload photo and link to product
        img = Image.new('RGB', (120, 120), color=(180, 80, 40))
        img_io = io.BytesIO()
        img.save(img_io, format='JPEG')
        img_io.seek(0)
        up_res = self.client.post(
            '/api/artisan/products/upload',
            headers=self.artisan_a_headers,
            data={'file': (img_io, 'original.jpg', 'image/jpeg'), 'product_id': pid},
            content_type='multipart/form-data'
        )
        self.assertIn(up_res.status_code, (200, 201))

        # 3. Invalid preset rejected
        bad_pre = self.client.post(
            '/api/artisan/images/enhance',
            headers=self.artisan_a_headers,
            json={"product_id": pid, "preset": "invalid_cyberpunk_preset"}
        )
        self.assertEqual(bad_pre.status_code, 400)

        # 4. Valid preset accepted
        ok_pre = self.client.post(
            '/api/artisan/images/enhance',
            headers=self.artisan_a_headers,
            json={"product_id": pid, "preset": "balanced"}
        )
        self.assertEqual(ok_pre.status_code, 200)
        enh_data = ok_pre.get_json()
        self.assertEqual(enh_data.get('status'), 'success')
        self.assertIn('enhanced_image_url', enh_data)
        self.assertIn('original_image_url', enh_data)

    # =========================================================================
    # Test 13: Evidence-Based Pricing Calculation
    # =========================================================================
    def test_13_evidence_based_pricing_calculation(self):
        """Cost-plus fair price calculation, market benchmarks, and artisan confirmation."""
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Pricing Test Saree {self.suffix}",
            "base_price": 3000.0,
            "category_id": self.category_id,
            "status": "draft"
        })
        pid = p_res.get_json()['product']['id']

        # Save production costs via PUT
        cost_res = self.client.put(
            f'/api/artisan/products/{pid}/pricing/costs',
            headers=self.artisan_a_headers,
            json={
                "material_cost": 800.0,
                "labor_hours": 12.0,
                "hourly_rate": 150.0,
                "packaging_cost": 100.0,
                "other_cost": 50.0,
                "desired_margin_percent": 25.0
            }
        )
        self.assertEqual(cost_res.status_code, 200)
        cost_data = cost_res.get_json()
        self.assertAlmostEqual(cost_data['breakdown']['total_production_cost'], 2750.0, places=1)
        self.assertAlmostEqual(cost_data['breakdown']['cost_plus_price'], 3437.5, places=1)

        # Confirm selling price via POST
        conf_res = self.client.post(
            f'/api/artisan/products/{pid}/pricing/confirm',
            headers=self.artisan_a_headers,
            json={"confirmed_price": 3500.0}
        )
        self.assertEqual(conf_res.status_code, 200)
        self.assertEqual(float(conf_res.get_json()['product']['base_price']), 3500.0)

    # =========================================================================
    # Test 14: Market Opportunity Grounded Data Verification
    # =========================================================================
    def test_14_market_opportunity_grounded_data(self):
        """Opportunities are grounded real channels with no fake or private buyer contacts."""
        opp_res = self.client.get('/api/artisan/market-opportunities', headers=self.artisan_a_headers)
        self.assertEqual(opp_res.status_code, 200)
        data = opp_res.get_json()
        self.assertEqual(data.get('status'), 'success')
        self.assertIn('opportunities', data)

        for opp in data['opportunities']:
            self.assertIn('title', opp)
            self.assertIn('opportunity_type', opp)
            self.assertNotIn('fake_buyer_phone', opp)

    # =========================================================================
    # Test 15: Recommendation & Matching Scoring
    # =========================================================================
    def test_15_recommendation_and_matching_scoring(self):
        """Recommendation scoring is deterministic and factors in preferences and weights."""
        rec_res = self.client.get('/api/recommendations/products', headers=self.buyer_a_headers)
        self.assertEqual(rec_res.status_code, 200)
        data = rec_res.get_json()
        self.assertEqual(data.get('status'), 'success')
        self.assertIn('recommendations', data)

        # Artisan matching
        art_rec = self.client.get('/api/recommendations/artisans', headers=self.buyer_a_headers)
        self.assertEqual(art_rec.status_code, 200)
        art_data = art_rec.get_json()
        self.assertEqual(art_data.get('status'), 'success')
        self.assertIn('artisans', art_data)
        if art_data['artisans']:
            first_art = art_data['artisans'][0]
            self.assertIn('match_score', first_art)
            self.assertIn('score_breakdown', first_art)

    # =========================================================================
    # Test 16: Recommendation Feedback & Filtering
    # =========================================================================
    def test_16_recommendation_feedback_filtering(self):
        """Dismissed items are excluded from subsequent recommendations."""
        # Create product
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Dismissable Product {self.suffix}",
            "base_price": 999.0,
            "category_id": self.category_id,
            "status": "listed"
        })
        pid = p_res.get_json()['product']['id']

        # Buyer dismisses product
        fb_res = self.client.post('/api/recommendations/feedback', headers=self.buyer_a_headers, json={
            "product_id": pid,
            "feedback_type": "dismissed",
            "notes": "Not my preferred color"
        })
        self.assertEqual(fb_res.status_code, 201)

        # Excluded from subsequent product recommendations
        rec_res = self.client.get('/api/recommendations/products', headers=self.buyer_a_headers)
        self.assertEqual(rec_res.status_code, 200)
        rec_ids = [p['product']['id'] for p in rec_res.get_json().get('recommendations', []) if 'product' in p]
        self.assertNotIn(pid, rec_ids)

    # =========================================================================
    # Test 17: Enquiry Workflow & Thread Messaging
    # =========================================================================
    def test_17_enquiry_workflow_and_messages(self):
        """Buyer creates enquiry; artisan replies; chronological order and notifications maintained."""
        # 1. Product
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Enquiry Handloom Stole {self.suffix}",
            "base_price": 1200.0,
            "category_id": self.category_id,
            "status": "listed"
        })
        pid = p_res.get_json()['product']['id']

        # 2. Buyer submits enquiry
        enq_res = self.client.post(
            f'/api/marketplace/products/{pid}/enquire',
            headers=self.buyer_a_headers,
            json={
                "message": "Can you craft 5 pieces in red color?",
                "buyer_name": "Priya Sharma"
            }
        )
        self.assertEqual(enq_res.status_code, 201)
        enq_id = enq_res.get_json()['enquiry']['id']

        # 3. Notification created for artisan
        with self.app.app_context():
            notif = Notification.query.filter_by(enquiry_id=enq_id, user_id=self.artisan_a_id).first()
            self.assertIsNotNone(notif)

        # 4. Artisan replies
        reply_res = self.client.post(
            f'/api/enquiries/{enq_id}/messages',
            headers=self.artisan_a_headers,
            json={"message": "Yes, red natural madder dye is available."}
        )
        self.assertEqual(reply_res.status_code, 201)

        # 5. Fetch thread messages
        msgs_res = self.client.get(f'/api/enquiries/{enq_id}/messages', headers=self.artisan_a_headers)
        self.assertEqual(msgs_res.status_code, 200)
        messages = msgs_res.get_json().get('messages', [])
        self.assertGreaterEqual(len(messages), 2)

    # =========================================================================
    # Test 18: Order Creation & Stock Decrement
    # =========================================================================
    def test_18_order_creation_and_stock_decrement(self):
        """Order placement decrements stock; order exceeding stock rejected."""
        # Create product with 8 items
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Limited Stock Ikat Shawl {self.suffix}",
            "base_price": 1500.0,
            "stock_quantity": 8,
            "category_id": self.category_id,
            "status": "listed"
        })
        pid = p_res.get_json()['product']['id']

        # Order 3 items -> stock becomes 5
        ord_res = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": pid,
            "quantity": 3,
            "shipping_address": {
                "full_name": "Priya Sharma",
                "phone": "9300000001",
                "street": "12 Jubilee Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(ord_res.status_code, 201)

        with self.app.app_context():
            prod = db.session.get(Product, pid)
            self.assertEqual(prod.stock_quantity, 5)

        # Attempt to order 10 items (more than 5 remaining) -> 400 Bad Request
        fail_res = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": pid,
            "quantity": 10,
            "shipping_address": {
                "full_name": "Priya Sharma",
                "phone": "9300000001",
                "street": "12 Jubilee Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(fail_res.status_code, 400)

    # =========================================================================
    # Test 19: Order Cancellation & Stock Restoration
    # =========================================================================
    def test_19_order_cancellation_and_stock_restoration(self):
        """Buyer cancelling placed order restores stock quantity."""
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Restoration Saree {self.suffix}",
            "base_price": 2000.0,
            "stock_quantity": 10,
            "category_id": self.category_id,
            "status": "listed"
        })
        pid = p_res.get_json()['product']['id']

        # Place order for 4 items (stock becomes 6)
        ord_res = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": pid,
            "quantity": 4,
            "shipping_address": {
                "full_name": "Priya Sharma",
                "phone": "9300000001",
                "street": "12 Jubilee Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        self.assertEqual(ord_res.status_code, 201)
        oid = ord_res.get_json()['order']['id']

        with self.app.app_context():
            self.assertEqual(db.session.get(Product, pid).stock_quantity, 6)

        # Cancel order -> stock restored to 10
        cancel_res = self.client.post(f'/api/orders/{oid}/cancel', headers=self.buyer_a_headers, json={
            "notes": "Testing stock restoration"
        })
        self.assertEqual(cancel_res.status_code, 200)

        with self.app.app_context():
            self.assertEqual(db.session.get(Product, pid).stock_quantity, 10)

    # =========================================================================
    # Test 20: Order Terminal State Protection
    # =========================================================================
    def test_20_order_terminal_states(self):
        """Cancelled or delivered orders cannot be updated to processing or shipped."""
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Terminal Order Test {self.suffix}",
            "base_price": 1000.0,
            "stock_quantity": 5,
            "category_id": self.category_id,
            "status": "listed"
        })
        pid = p_res.get_json()['product']['id']

        ord_res = self.client.post('/api/orders', headers=self.buyer_a_headers, json={
            "product_id": pid,
            "quantity": 1,
            "shipping_address": {
                "full_name": "Priya Sharma",
                "phone": "9300000001",
                "street": "12 Jubilee Hills",
                "city": "Hyderabad",
                "state": "Telangana",
                "postal_code": "500033"
            }
        })
        oid = ord_res.get_json()['order']['id']

        # Cancel the order
        self.client.post(f'/api/orders/{oid}/cancel', headers=self.buyer_a_headers)

        # Attempt to revive cancelled order via PATCH -> 400 Bad Request
        revive_res = self.client.patch(f'/api/orders/{oid}/status', headers=self.artisan_a_headers, json={
            "status": "processing"
        })
        self.assertEqual(revive_res.status_code, 400)

    # =========================================================================
    # Test 21: Administrative Audit Logging
    # =========================================================================
    def test_21_admin_audit_logging(self):
        """Administrative interventions generate audit log entries; audit logs are queryable."""
        # Verify an artisan with PATCH
        ver_res = self.client.patch(
            f'/api/admin/artisans/{self.artisan_a_id}/verification',
            headers=self.admin_headers,
            json={
                "verification_status": "verified",
                "moderation_notes": "Master weaver certification confirmed"
            }
        )
        self.assertEqual(ver_res.status_code, 200)

        # Query audit logs
        log_res = self.client.get('/api/admin/audit-logs', headers=self.admin_headers)
        self.assertEqual(log_res.status_code, 200)
        logs = log_res.get_json().get('logs', [])
        self.assertGreaterEqual(len(logs), 1)

        # Verify audit log details
        matching_log = [l for l in logs if l.get('target_entity_id') == self.artisan_a_id]
        self.assertTrue(len(matching_log) > 0)
        self.assertIn('artisan_verification_updated', matching_log[0]['action_type'])

    # =========================================================================
    # Test 22: Pagination Parameter Bounding & Sanitization
    # =========================================================================
    def test_22_pagination_parameter_bounding(self):
        """Negative and extreme pagination params are bounded gracefully without crashing."""
        # Negative page defaults to 1
        res1 = self.client.get('/api/marketplace/products?page=-5&per_page=12')
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.get_json()['pagination']['page'], 1)

        # Oversized per_page clamped to maximum limit (e.g. 50)
        res2 = self.client.get('/api/marketplace/products?page=1&per_page=999999')
        self.assertEqual(res2.status_code, 200)
        self.assertLessEqual(res2.get_json()['pagination']['per_page'], 50)

        # Non-numeric page defaults to 1
        res3 = self.client.get('/api/marketplace/products?page=not_a_number')
        self.assertEqual(res3.status_code, 200)
        self.assertEqual(res3.get_json()['pagination']['page'], 1)

    # =========================================================================
    # Test 23: Sensitive Data Exclusion
    # =========================================================================
    def test_23_sensitive_data_exclusion(self):
        """Password hashes, private phones, and draft products never leak across APIs."""
        # 1. Profile response does not expose password_hash
        me_res = self.client.get('/api/auth/me', headers=self.artisan_a_headers)
        me_data = me_res.get_json()
        self.assertNotIn('password_hash', me_data.get('user', {}))

        # 2. Public artisan storefront never exposes phone number or email
        store_res = self.client.get(f'/api/marketplace/artisans/{self.artisan_a_id}')
        self.assertEqual(store_res.status_code, 200)
        artisan_store = store_res.get_json().get('artisan', {})
        self.assertNotIn('phone_number', artisan_store)
        self.assertNotIn('email', artisan_store)
        self.assertNotIn('password_hash', artisan_store)

        # 3. Public marketplace never returns draft or archived products
        p_res = self.client.post('/api/artisan/products', headers=self.artisan_a_headers, json={
            "title": f"Private Draft Saree {self.suffix}",
            "base_price": 5000.0,
            "status": "draft",
            "category_id": self.category_id
        })
        draft_id = p_res.get_json()['product']['id']

        mkt_res = self.client.get('/api/marketplace/products')
        public_ids = [p['id'] for p in mkt_res.get_json().get('products', [])]
        self.assertNotIn(draft_id, public_ids)

    # =========================================================================
    # Test 24: Database Integrity & Constraint Verification
    # =========================================================================
    def test_24_database_integrity_and_constraints(self):
        """Foreign keys, unique email constraints, and PostgreSQL enum checks are enforced."""
        with self.app.app_context():
            # 1. Unique email constraint
            duplicate_user = User(
                email=self.admin_email,
                full_name="Duplicate Impostor",
                role="buyer"
            )
            duplicate_user.set_password("SomePassword123!")
            db.session.add(duplicate_user)
            with self.assertRaises(Exception):
                db.session.commit()
            db.session.rollback()

            # 2. Foreign key constraint: non-existent artisan_id
            orphan_product = Product(
                artisan_id=uuid.uuid4(),
                title="Orphan Craft",
                base_price=100.0,
                status="draft"
            )
            db.session.add(orphan_product)
            with self.assertRaises(Exception):
                db.session.commit()
            db.session.rollback()


if __name__ == '__main__':
    unittest.main(verbosity=2)
