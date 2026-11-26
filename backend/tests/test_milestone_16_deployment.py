"""
Milestone 16: Production Configuration, Deployment Readiness & Security Hardening Tests.
"""
import os
import sys
import uuid
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from config import _normalize_database_url, DEFAULT_DEV_SECRET_KEY, DEFAULT_DEV_JWT_SECRET_KEY
from extensions import db
from app.models.user import User
from app.services.storage_service import StorageService
from app.services.ai_catalog_service import AICatalogService


class Milestone16DeploymentTests(unittest.TestCase):
    """Verifies production configuration guards, security headers, storage, and edge-case handling."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        cls.suffix = uuid.uuid4().hex[:8]
        cls.buyer_email = f"m16_buyer_{cls.suffix}@fairtrade.org"
        reg = cls.client.post('/api/auth/register', json={
            'email': cls.buyer_email,
            'password': 'BuyerPassword123!',
            'full_name': 'M16 Test Buyer',
            'role': 'buyer',
            'preferred_language': 'en',
        }).get_json()
        cls.buyer_id = reg['user']['id']
        cls.buyer_headers = {'Authorization': f"Bearer {reg['access_token']}"}

    def test_01_database_url_normalization(self):
        """Normalizes postgres:// and postgresql:// to postgresql+psycopg:// preserving SSL params."""
        self.assertEqual(
            _normalize_database_url('postgres://u:p@host.neon.tech/db?sslmode=require'),
            'postgresql+psycopg://u:p@host.neon.tech/db?sslmode=require'
        )
        self.assertEqual(
            _normalize_database_url('postgresql://u:p@host.neon.tech/db?sslmode=require'),
            'postgresql+psycopg://u:p@host.neon.tech/db?sslmode=require'
        )
        self.assertEqual(
            _normalize_database_url('postgresql+psycopg://u:p@localhost:5432/db'),
            'postgresql+psycopg://u:p@localhost:5432/db'
        )

    def test_02_production_rejects_default_secrets(self):
        """Production mode refuses to boot with insecure dev secret keys."""
        with patch.dict(os.environ, {
            'FLASK_ENV': 'production',
            'SECRET_KEY': DEFAULT_DEV_SECRET_KEY,
            'JWT_SECRET_KEY': DEFAULT_DEV_JWT_SECRET_KEY,
            'DATABASE_URL': 'postgresql+psycopg://u:p@localhost:5432/db'
        }, clear=False):
            with self.assertRaises(RuntimeError):
                create_app('production')

    def test_03_production_config_security_settings(self):
        """Production mode enforces DEBUG=False, Secure cookies, and SameSite=None."""
        import importlib
        import config as cfg_module
        with patch.dict(os.environ, {
            'FLASK_ENV': 'production',
            'SECRET_KEY': 'prod-super-strong-random-secret-key-xyz-999',
            'JWT_SECRET_KEY': 'prod-super-strong-jwt-secret-key-xyz-999',
            'DATABASE_URL': 'postgresql://u:p@ep-test.neon.tech/artisan?sslmode=require',
            'CORS_ORIGINS': 'https://kalasetu.vercel.app/',
        }, clear=False):
            importlib.reload(cfg_module)
            prod_cfg = cfg_module.ProductionConfig
            self.assertFalse(prod_cfg.DEBUG)
            self.assertFalse(prod_cfg.TESTING)
            self.assertTrue(prod_cfg.JWT_COOKIE_SECURE)
            self.assertEqual(prod_cfg.JWT_COOKIE_SAMESITE, 'None')
            self.assertEqual(prod_cfg.CORS_ORIGINS, ['https://kalasetu.vercel.app'])
            self.assertTrue(prod_cfg.SQLALCHEMY_DATABASE_URI.startswith('postgresql+psycopg://'))
        importlib.reload(cfg_module)

    def test_04_health_and_security_headers(self):
        """Health endpoint responds 200 and attaches security headers."""
        res = self.client.get('/api/health')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json().get('status'), 'healthy')
        self.assertEqual(res.headers.get('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(res.headers.get('X-Frame-Options'), 'DENY')

    def test_05_invalid_query_params_do_not_crash(self):
        """Non-integer limit parameter on public endpoints degrades gracefully."""
        res = self.client.get('/api/marketplace/featured?limit=notanumber')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json().get('status'), 'success')

    def test_06_deactivated_user_blocked_on_jwt_routes(self):
        """Deactivated users are blocked immediately across @jwt_required() routes."""
        with self.app.app_context():
            u = db.session.get(User, self.buyer_id)
            u.is_active = False
            db.session.commit()

        try:
            res_notif = self.client.get('/api/notifications', headers=self.buyer_headers)
            self.assertEqual(res_notif.status_code, 403)
            res_pref = self.client.get('/api/buyer/preferences', headers=self.buyer_headers)
            self.assertEqual(res_pref.status_code, 403)
        finally:
            with self.app.app_context():
                u = db.session.get(User, self.buyer_id)
                u.is_active = True
                db.session.commit()

    def test_07_storage_ssrf_and_path_traversal_protection(self):
        """StorageService blocks private/loopback URLs and directory traversal."""
        with self.app.app_context():
            data, _, err = StorageService.read_image_bytes('http://127.0.0.1:5000/secret')
            self.assertIsNone(data)
            self.assertIn('unsafe', err.lower())

            res_trav = self.client.get('/api/uploads/products/../../config.py')
            self.assertEqual(res_trav.status_code, 404)

    def test_08_cloudinary_upload_integration(self):
        """When Cloudinary credentials are set, StorageService uploads via HTTPS and returns secure_url."""
        mock_resp = MagicMock()
        mock_resp.status_code = 200
        mock_resp.json.return_value = {'secure_url': 'https://res.cloudinary.com/demo/image/upload/v1/test.jpg'}

        with self.app.app_context():
            with patch.dict(os.environ, {
                'CLOUDINARY_CLOUD_NAME': 'demo',
                'CLOUDINARY_API_KEY': '12345',
                'CLOUDINARY_API_SECRET': 'secret123',
            }, clear=False):
                with patch('app.services.storage_service.requests.post', return_value=mock_resp) as mock_post:
                    url, err = StorageService.upload_image_bytes(b'fake-jpeg-bytes', 'sample.jpg', 'image/jpeg')
                    self.assertIsNone(err)
                    self.assertEqual(url, 'https://res.cloudinary.com/demo/image/upload/v1/test.jpg')
                    self.assertTrue(mock_post.called)

    def test_09_ai_rate_limit_handled_gracefully(self):
        """Gemini HTTP 429 rate-limit response returns clean user-friendly error without key exposure."""
        mock_resp = MagicMock()
        mock_resp.status_code = 429
        with self.app.app_context():
            with patch('app.services.ai_catalog_service.requests.post', return_value=mock_resp):
                parsed, err = AICatalogService._call_gemini_vision(
                    api_key='super-secret-gemini-key',
                    model='gemini-2.5-flash',
                    prompt='test',
                    base64_image='AAAA',
                    mime_type='image/jpeg',
                )
                self.assertIsNone(parsed)
                self.assertIn('rate limit', err.lower())
                self.assertNotIn('super-secret-gemini-key', err)


if __name__ == '__main__':
    unittest.main(verbosity=2)
