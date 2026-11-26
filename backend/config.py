"""
Application configuration module.
Loads settings from environment variables using python-dotenv.
"""
import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent

# Load environment variables from backend/.env if present
env_path = BASE_DIR / '.env'
if env_path.exists():
    load_dotenv(dotenv_path=env_path)
else:
    load_dotenv()

DEFAULT_DEV_SECRET_KEY = 'dev-secret-key-artisan-marketplace-2026'
DEFAULT_DEV_JWT_SECRET_KEY = 'dev-jwt-secret-artisan-marketplace-2026'


def _normalize_database_url(raw_url: str | None) -> str:
    """
    Normalizes PostgreSQL connection URLs for SQLAlchemy + Psycopg 3.
    Managed providers (Render, Neon, Supabase, Railway) often supply URLs
    starting with 'postgres://' or 'postgresql://' without '+psycopg'.
    """
    if not raw_url:
        return 'postgresql+psycopg://postgres:postgres@localhost:5432/artisan_marketplace'

    url = raw_url.strip()
    if url.startswith('postgres://'):
        url = 'postgresql+psycopg://' + url[len('postgres://'):]
    elif url.startswith('postgresql://'):
        url = 'postgresql+psycopg://' + url[len('postgresql://'):]

    ssl_mode = os.getenv('DB_SSLMODE', '').strip()
    if ssl_mode and 'sslmode=' not in url:
        separator = '&' if '?' in url else '?'
        url = f"{url}{separator}sslmode={ssl_mode}"

    return url


class Config:
    """Base configuration class."""
    SECRET_KEY = os.getenv('SECRET_KEY') or DEFAULT_DEV_SECRET_KEY
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY') or DEFAULT_DEV_JWT_SECRET_KEY

    # PostgreSQL connection string using Psycopg 3 dialect (postgresql+psycopg)
    SQLALCHEMY_DATABASE_URI = _normalize_database_url(os.getenv('DATABASE_URL'))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        'pool_pre_ping': True,
        'pool_recycle': 300,
    }

    # JWT Authentication Configuration
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=int(os.getenv('JWT_ACCESS_TOKEN_MINUTES', 30)))
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=int(os.getenv('JWT_REFRESH_TOKEN_DAYS', 30)))
    JWT_TOKEN_LOCATION = ['headers', 'cookies']
    JWT_COOKIE_SECURE = os.getenv('JWT_COOKIE_SECURE', 'False').lower() in ('true', '1', 't')
    JWT_COOKIE_HTTPONLY = True
    JWT_COOKIE_SAMESITE = os.getenv('JWT_COOKIE_SAMESITE', 'Lax')
    JWT_REFRESH_COOKIE_NAME = 'refresh_token_cookie'
    JWT_COOKIE_CSRF_PROTECT = False

    # Product Image Uploads & Persistent Cloud Storage Configuration
    UPLOAD_FOLDER = os.getenv('UPLOAD_FOLDER', str(BASE_DIR / 'uploads' / 'products'))
    MAX_CONTENT_LENGTH = int(os.getenv('MAX_CONTENT_LENGTH', 5 * 1024 * 1024))  # 5 MB
    ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png', 'webp'}
    ALLOWED_IMAGE_MIMES = {'image/jpeg', 'image/png', 'image/webp'}

    CLOUDINARY_URL = os.getenv('CLOUDINARY_URL')
    CLOUDINARY_CLOUD_NAME = os.getenv('CLOUDINARY_CLOUD_NAME')
    CLOUDINARY_API_KEY = os.getenv('CLOUDINARY_API_KEY')
    CLOUDINARY_API_SECRET = os.getenv('CLOUDINARY_API_SECRET')
    CLOUDINARY_FOLDER = os.getenv('CLOUDINARY_FOLDER', 'artisan-marketplace/products')

    # AI Vision & Multilingual Catalog Generation Configuration
    GEMINI_API_KEY = os.getenv('GEMINI_API_KEY') or os.getenv('GOOGLE_API_KEY')
    GEMINI_MODEL = os.getenv('GEMINI_MODEL', 'gemini-2.5-flash')
    OPENAI_API_KEY = os.getenv('OPENAI_API_KEY')
    OPENAI_MODEL = os.getenv('OPENAI_MODEL', 'gpt-4o-mini')
    GEMINI_TIMEOUT_SECONDS = int(os.getenv('GEMINI_TIMEOUT_SECONDS', 45))

    # CORS origins allowed (strip whitespace and trailing slashes for exact origin matching)
    cors_env = os.getenv('CORS_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173')
    CORS_ORIGINS = [origin.strip().rstrip('/') for origin in cors_env.split(',') if origin.strip()]

    PORT = int(os.getenv('PORT', 5000))
    DEBUG = os.getenv('FLASK_DEBUG', 'True').lower() in ('true', '1', 't')


class DevelopmentConfig(Config):
    """Development environment configuration."""
    DEBUG = True


class ProductionConfig(Config):
    """Production environment configuration."""
    DEBUG = False
    TESTING = False
    JWT_COOKIE_SECURE = os.getenv('JWT_COOKIE_SECURE', 'True').lower() in ('true', '1', 't')
    # Cross-domain frontend (Vercel) -> backend (Render) requires SameSite=None + Secure=True for HttpOnly cookies
    JWT_COOKIE_SAMESITE = os.getenv('JWT_COOKIE_SAMESITE', 'None')
    SESSION_COOKIE_SECURE = True
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = 'Lax'


class TestingConfig(Config):
    """Testing environment configuration."""
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv('TEST_DATABASE_URL', 'postgresql+psycopg://postgres:postgres@localhost:5432/artisan_marketplace_test')
    )


config_by_name = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig,
}
