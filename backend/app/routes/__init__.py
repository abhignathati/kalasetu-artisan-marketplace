"""
Routes package initialization.
Exports all blueprints for registration with the Flask app.
"""
from app.routes.health import health_bp
from app.routes.auth import auth_bp
from app.routes.artisan import artisan_bp

__all__ = ['health_bp', 'auth_bp', 'artisan_bp']
