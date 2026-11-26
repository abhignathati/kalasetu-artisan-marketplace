"""
Application factory module.
Creates and configures the Flask application instance, initializes extensions,
configures JWT token blocklist checking, registers blueprints, and defines admin CLI commands.
"""
import os
import click
from flask import Flask, jsonify, send_from_directory, abort
from werkzeug.utils import secure_filename
from config import config_by_name, DEFAULT_DEV_SECRET_KEY, DEFAULT_DEV_JWT_SECRET_KEY
from extensions import db, jwt, cors
from app.routes.health import health_bp
from app.routes.auth import auth_bp
from app.routes.artisan import artisan_bp
from app.routes.marketplace import marketplace_bp
from app.routes.enquiry import enquiry_bp
from app.routes.order import order_bp
from app.routes.recommendation import recommendation_bp
from app.routes.admin import admin_bp
from app.routes.cart import cart_bp


def create_app(config_name=None):
    """
    Application factory pattern.
    Initializes extensions, loads configuration, and registers blueprints.
    """
    if config_name is None:
        config_name = os.getenv('FLASK_ENV', 'development')

    app = Flask(__name__)

    # Load configuration
    config_class = config_by_name.get(config_name, config_by_name['default'])
    app.config.from_object(config_class)

    # Enforce secure production configuration
    if config_name == 'production' and not app.config.get('TESTING'):
        app.config['DEBUG'] = False
        if not app.config.get('SECRET_KEY') or app.config.get('SECRET_KEY') == DEFAULT_DEV_SECRET_KEY:
            raise RuntimeError('SECRET_KEY must be set to a secure random value in production.')
        if not app.config.get('JWT_SECRET_KEY') or app.config.get('JWT_SECRET_KEY') == DEFAULT_DEV_JWT_SECRET_KEY:
            raise RuntimeError('JWT_SECRET_KEY must be set to a secure random value in production.')
        if not os.getenv('DATABASE_URL'):
            raise RuntimeError('DATABASE_URL must be configured in production.')

    # Ensure uploads directory exists
    upload_folder = app.config.get('UPLOAD_FOLDER')
    if upload_folder:
        os.makedirs(upload_folder, exist_ok=True)

    # Initialize extensions
    db.init_app(app)
    jwt.init_app(app)

    # Configure CORS for API routes
    cors.init_app(
        app,
        resources={
            r"/api/*": {
                "origins": app.config.get('CORS_ORIGINS', ['http://localhost:5173', 'http://127.0.0.1:5173'])
            }
        },
        supports_credentials=True,
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization", "X-Requested-With"]
    )

    # -------------------------------------------------------------
    # JWT Callbacks & Server-Side Token Revocation
    # -------------------------------------------------------------
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload: dict):
        """Check if JWT jti has been added to the database blocklist."""
        jti = jwt_payload.get('jti')
        from app.models.token_blocklist import TokenBlocklist
        token = TokenBlocklist.query.filter_by(jti=jti).first()
        return token is not None

    @jwt.revoked_token_loader
    def revoked_token_callback(jwt_header, jwt_payload):
        return jsonify({
            'status': 'error',
            'error': 'Unauthorized',
            'message': 'This session token has been revoked. Please log in again.'
        }), 401

    @jwt.expired_token_loader
    def expired_token_callback(jwt_header, jwt_payload):
        return jsonify({
            'status': 'error',
            'error': 'TokenExpired',
            'message': 'Authentication token has expired. Please refresh your session.'
        }), 401

    @jwt.invalid_token_loader
    def invalid_token_callback(error_string):
        return jsonify({
            'status': 'error',
            'error': 'InvalidToken',
            'message': 'Token is invalid or malformed.'
        }), 401

    @jwt.unauthorized_loader
    def missing_token_callback(error_string):
        return jsonify({
            'status': 'error',
            'error': 'Unauthorized',
            'message': 'Authorization token is missing. Please log in to continue.'
        }), 401

    # Register blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(artisan_bp)
    app.register_blueprint(marketplace_bp)
    app.register_blueprint(enquiry_bp)
    app.register_blueprint(order_bp)
    app.register_blueprint(recommendation_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(cart_bp)

    # Error handler for files exceeding MAX_CONTENT_LENGTH (5MB)
    @app.errorhandler(413)
    def request_entity_too_large(error):
        return jsonify({
            'status': 'error',
            'error': 'FileTooLarge',
            'message': 'File size exceeds the 5 MB limit. Please select a smaller photo.'
        }), 413

    @app.errorhandler(404)
    def not_found_error(error):
        return jsonify({
            'status': 'error',
            'error': 'NotFound',
            'message': 'The requested resource was not found.'
        }), 404

    @app.errorhandler(405)
    def method_not_allowed_error(error):
        return jsonify({
            'status': 'error',
            'error': 'MethodNotAllowed',
            'message': 'HTTP method is not allowed for this endpoint.'
        }), 405

    @app.errorhandler(500)
    def internal_server_error(error):
        app.logger.error('Unhandled internal server error: %s', error, exc_info=True)
        return jsonify({
            'status': 'error',
            'error': 'InternalServerError',
            'message': 'An unexpected server error occurred. Please try again later.'
        }), 500

    @app.after_request
    def add_security_headers(response):
        response.headers.setdefault('X-Content-Type-Options', 'nosniff')
        response.headers.setdefault('X-Frame-Options', 'DENY')
        response.headers.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        return response

    # Static file serving endpoint for uploaded product images
    @app.route('/api/uploads/products/<path:filename>', methods=['GET'])
    def serve_product_image(filename):
        """Serve uploaded product image statically with directory traversal protection."""
        safe_name = secure_filename(os.path.basename(filename))
        if not safe_name or safe_name != filename:
            abort(404)
        target_dir = os.path.abspath(app.config.get('UPLOAD_FOLDER'))
        response = send_from_directory(target_dir, safe_name)
        response.headers['Cache-Control'] = 'public, max-age=86400'
        return response

    # Root route providing basic discovery
    @app.route('/', methods=['GET'])
    def root():
        return {
            'service': 'AI-Driven Market Linkage & Smart Cataloging API',
            'version': '1.0.0',
            'endpoints': {
                'health': '/api/health',
                'db_health': '/api/db-health',
                'auth': {
                    'register': '/api/auth/register',
                    'login': '/api/auth/login',
                    'logout': '/api/auth/logout',
                    'me': '/api/auth/me',
                    'refresh': '/api/auth/refresh'
                },
                'artisan': {
                    'profile': '/api/artisan/profile',
                    'dashboard': '/api/artisan/dashboard',
                    'products': '/api/artisan/products',
                    'upload': '/api/artisan/products/upload'
                },
                'admin': {
                    'dashboard': '/api/admin/dashboard',
                    'users': '/api/admin/users',
                    'artisans': '/api/admin/artisans',
                    'products': '/api/admin/products',
                    'orders': '/api/admin/orders',
                    'enquiries': '/api/admin/enquiries',
                    'analytics': '/api/admin/analytics',
                    'audit_logs': '/api/admin/audit-logs'
                },
                'uploads': '/api/uploads/products/<filename>'
            }
        }, 200

    # -------------------------------------------------------------
    # Administrative CLI Command
    # Controlled process for creating administrator accounts safely
    # -------------------------------------------------------------
    @app.cli.command('create-admin')
    @click.option('--email', prompt=True, help='Administrator email address')
    @click.option('--password', prompt=True, hide_input=True, confirmation_prompt=True, help='Administrator password')
    @click.option('--name', prompt=True, help='Administrator full name')
    def create_admin_cmd(email, password, name):
        """Creates an administrator account through controlled CLI process."""
        from app.models.user import User
        from app.utils.validators import validate_email, validate_password

        valid_e, clean_e = validate_email(email)
        if not valid_e:
            click.echo(f"Error: {clean_e}")
            return

        valid_p, p_err = validate_password(password)
        if not valid_p:
            click.echo(f"Error: {p_err}")
            return

        if User.query.filter(db.func.lower(User.email) == clean_e).first():
            click.echo(f"Error: User with email '{clean_e}' already exists.")
            return

        admin = User(
            email=clean_e,
            full_name=name.strip(),
            role='admin',
            preferred_language='en'
        )
        admin.set_password(password)
        db.session.add(admin)
        db.session.commit()
        click.echo(f"Success: Administrator '{clean_e}' created successfully.")

    return app
