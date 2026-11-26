"""
Automated Test Runner for Milestone 3 using Python standard library unittest.
Requires zero external testing packages and connects directly to live PostgreSQL.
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
from app.models.token_blocklist import TokenBlocklist


class Milestone3TestSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

    def test_01_artisan_registration(self):
        """Test 1: Artisan registration with real DB persistence."""
        unique_suffix = uuid.uuid4().hex[:8]
        phone_suffix = uuid.uuid4().int % 100000000
        phone = f"98{phone_suffix:08d}"
        email = f"artisan_{unique_suffix}@crafts.org"
        payload = {
            "email": email,
            "password": "Password123!",
            "full_name": "Ramesh Varma",
            "role": "artisan",
            "phone_number": phone,
            "preferred_language": "te"
        }
        res = self.client.post('/api/auth/register', json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['user']['email'], email)
        self.assertEqual(data['user']['role'], 'artisan')
        self.assertIn('access_token', data)
        self.assertIn('refresh_token', data)
        self.assertNotIn('password_hash', data['user'])

        # Direct database verification
        with self.app.app_context():
            user = User.query.filter_by(email=email).first()
            self.assertIsNotNone(user)
            self.assertTrue(user.check_password("Password123!"))
            self.assertIsNotNone(user.artisan_profile)

    def test_02_buyer_registration(self):
        """Test 2: Buyer registration."""
        unique_suffix = uuid.uuid4().hex[:8]
        phone_suffix = uuid.uuid4().int % 100000000
        phone = f"91{phone_suffix:08d}"
        email = f"buyer_{unique_suffix}@fairtrade.org"
        payload = {
            "email": email,
            "password": "BuyerSecure123!",
            "full_name": "Priya Sharma",
            "role": "buyer",
            "phone_number": phone,
            "preferred_language": "hi"
        }
        res = self.client.post('/api/auth/register', json=payload)
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['user']['role'], 'buyer')
        self.assertIn('access_token', data)

        with self.app.app_context():
            user = User.query.filter_by(email=email).first()
            self.assertIsNotNone(user)
            self.assertIsNone(user.artisan_profile)

    def test_03_duplicate_email_rejection(self):
        """Test 3: Duplicate email rejection (HTTP 409 Conflict)."""
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"dup_{unique_suffix}@test.com"
        payload = {
            "email": email,
            "password": "Password123!",
            "full_name": "Original User",
            "role": "artisan"
        }
        res1 = self.client.post('/api/auth/register', json=payload)
        self.assertEqual(res1.status_code, 201)

        # Duplicate email test
        dup_payload = {
            "email": email.upper(),
            "password": "Password456!",
            "full_name": "Imposter User",
            "role": "artisan"
        }
        res2 = self.client.post('/api/auth/register', json=dup_payload)
        self.assertEqual(res2.status_code, 409)
        self.assertIn("already exists", res2.get_json()['message'])

    def test_04_login_success_and_failure(self):
        """Test 4 & 5: Login with correct and incorrect password."""
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"login_{unique_suffix}@crafts.org"
        password = "CorrectPassword123!"

        self.client.post('/api/auth/register', json={
            "email": email,
            "password": password,
            "full_name": "Login Tester",
            "role": "artisan"
        })

        # Test 5: Incorrect password
        bad_login = self.client.post('/api/auth/login', json={
            "email": email,
            "password": "WrongPassword999!"
        })
        self.assertEqual(bad_login.status_code, 401)
        self.assertIn("Invalid email", bad_login.get_json()['message'])

        # Test 4: Correct password
        good_login = self.client.post('/api/auth/login', json={
            "email": email,
            "password": password
        })
        self.assertEqual(good_login.status_code, 200)
        login_data = good_login.get_json()
        self.assertEqual(login_data['status'], 'success')
        self.assertIn('access_token', login_data)

    def test_06_and_07_protected_routes(self):
        """Test 6 & 7: Accessing protected routes without and with token."""
        # Without token -> 401
        no_token = self.client.get('/api/auth/me')
        self.assertEqual(no_token.status_code, 401)

        # With token -> 200
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"auth_me_{unique_suffix}@crafts.org"
        reg = self.client.post('/api/auth/register', json={
            "email": email,
            "password": "Password123!",
            "full_name": "Auth Me User",
            "role": "artisan"
        }).get_json()

        token = reg['access_token']
        with_token = self.client.get('/api/auth/me', headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(with_token.status_code, 200)
        data = with_token.get_json()
        self.assertEqual(data['user']['email'], email)

    def test_08_refresh_token_functionality(self):
        """Test 8: Refresh token functionality."""
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"refresh_{unique_suffix}@crafts.org"
        reg = self.client.post('/api/auth/register', json={
            "email": email,
            "password": "Password123!",
            "full_name": "Refresh Tester",
            "role": "artisan"
        }).get_json()

        refresh_token = reg['refresh_token']
        res = self.client.post('/api/auth/refresh', headers={"Authorization": f"Bearer {refresh_token}"})
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('access_token', data)

    def test_09_role_based_access_restrictions(self):
        """Test 9: Role-based access control (buyer cannot access artisan-only profile)."""
        unique_suffix = uuid.uuid4().hex[:8]
        buyer_email = f"buyer_rbac_{unique_suffix}@test.org"
        buyer_reg = self.client.post('/api/auth/register', json={
            "email": buyer_email,
            "password": "Password123!",
            "full_name": "Buyer Person",
            "role": "buyer"
        }).get_json()

        buyer_token = buyer_reg['access_token']
        res = self.client.get('/api/artisan/profile', headers={"Authorization": f"Bearer {buyer_token}"})
        self.assertEqual(res.status_code, 403)
        self.assertEqual(res.get_json()['error'], 'Forbidden')

    def test_10_and_11_artisan_profile_creation_and_update(self):
        """Test 10 & 11: Artisan profile creation and update."""
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"artisan_prof_{unique_suffix}@crafts.org"
        reg = self.client.post('/api/auth/register', json={
            "email": email,
            "password": "Password123!",
            "full_name": "Lakshmi Devi",
            "role": "artisan"
        }).get_json()

        artisan_token = reg['access_token']

        profile_payload = {
            "state": "Telangana",
            "district": "Yadadri Bhuvanagiri",
            "village_or_town": "Pochampally",
            "craft_category": "Handloom & Textiles",
            "craft_type": "Pochampally Ikat Silk",
            "years_of_experience": 15,
            "bio": "Third-generation Ikat weaver preserving traditional tie-and-dye weaving techniques."
        }

        save_res = self.client.put('/api/artisan/profile', json=profile_payload, headers={"Authorization": f"Bearer {artisan_token}"})
        self.assertEqual(save_res.status_code, 200)
        saved = save_res.get_json()
        self.assertEqual(saved['status'], 'success')
        self.assertEqual(saved['profile']['state'], "Telangana")
        self.assertEqual(saved['profile']['years_of_experience'], 15)
        self.assertTrue(saved['onboarding_completed'])

        # Retrieve profile
        get_res = self.client.get('/api/artisan/profile', headers={"Authorization": f"Bearer {artisan_token}"})
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.get_json()['profile']['craft_type'], "Pochampally Ikat Silk")

    def test_12_logout_and_token_revocation(self):
        """Test 12: Logout and server-side token revocation via blocklist."""
        unique_suffix = uuid.uuid4().hex[:8]
        email = f"logout_{unique_suffix}@crafts.org"
        reg = self.client.post('/api/auth/register', json={
            "email": email,
            "password": "Password123!",
            "full_name": "Logout Tester",
            "role": "artisan"
        }).get_json()

        access_token = reg['access_token']
        refresh_token = reg['refresh_token']

        # Confirm token works before logout
        check_before = self.client.get('/api/auth/me', headers={"Authorization": f"Bearer {access_token}"})
        self.assertEqual(check_before.status_code, 200)

        # Logout
        logout_res = self.client.post(
            '/api/auth/logout',
            json={"refresh_token": refresh_token},
            headers={"Authorization": f"Bearer {access_token}"}
        )
        self.assertEqual(logout_res.status_code, 200)

        # Access with revoked token must be rejected with 401
        check_after = self.client.get('/api/auth/me', headers={"Authorization": f"Bearer {access_token}"})
        self.assertEqual(check_after.status_code, 401)
        self.assertIn("revoked", check_after.get_json()['message'])

    def test_13_security_admin_registration_prevented(self):
        """Security: Public admin registration must be rejected."""
        res = self.client.post('/api/auth/register', json={
            "email": "malicious_admin@evil.com",
            "password": "Password123!",
            "full_name": "Sneaky Admin",
            "role": "admin"
        })
        self.assertEqual(res.status_code, 400)
        self.assertIn("Administrator accounts cannot be created", res.get_json()['message'])


if __name__ == '__main__':
    unittest.main(verbosity=2)
