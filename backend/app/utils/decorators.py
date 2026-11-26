"""
Authentication and authorization decorators.
Enforces role-based access control (RBAC) on backend endpoints.
"""
from functools import wraps
from flask import jsonify, g
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.models.user import User
from extensions import db


def role_required(*allowed_roles):
    """
    Decorator to protect routes by user role.
    Requires a valid JWT access token and verifies the user's role in the database.
    
    Usage:
        @artisan_bp.route('/profile', methods=['GET'])
        @role_required('artisan')
        def get_profile():
            ...
    """
    def decorator(fn):
        @wraps(fn)
        @jwt_required()
        def wrapper(*args, **kwargs):
            user_id = get_jwt_identity()
            user = db.session.get(User, user_id)

            if not user:
                return jsonify({
                    'status': 'error',
                    'error': 'Unauthorized',
                    'message': 'User account not found or has been deactivated.'
                }), 401

            if not user.is_active:
                return jsonify({
                    'status': 'error',
                    'error': 'Forbidden',
                    'message': 'Your account has been deactivated. Please contact support.'
                }), 403

            if user.role not in allowed_roles:
                return jsonify({
                    'status': 'error',
                    'error': 'Forbidden',
                    'message': f'Access restricted. Requires one of the following roles: {", ".join(allowed_roles)}.',
                    'current_role': user.role
                }), 403

            # Store authenticated user on Flask's request context `g`
            g.current_user = user
            return fn(*args, **kwargs)
        return wrapper
    return decorator


def get_active_user():
    """
    Fetches the currently authenticated user by JWT identity and verifies active status.
    Returns (user, None) on success, or (None, (json_response, status_code)) if missing/deactivated.
    """
    user_id = get_jwt_identity()
    user = db.session.get(User, user_id)
    if not user:
        return None, (jsonify({
            'status': 'error',
            'error': 'Unauthorized',
            'message': 'User account not found or has been deactivated.'
        }), 401)
    if not user.is_active:
        return None, (jsonify({
            'status': 'error',
            'error': 'Forbidden',
            'message': 'Your account has been deactivated. Please contact support.'
        }), 403)
    g.current_user = user
    return user, None
