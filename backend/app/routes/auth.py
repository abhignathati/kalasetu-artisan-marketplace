"""
Authentication routes for registration, login, token refresh, and logout.
Follows secure JWT practices: access token in response, refresh token in HttpOnly cookie.
"""
from flask import Blueprint, request, jsonify, make_response, current_app
from flask_jwt_extended import (
    jwt_required,
    get_jwt_identity,
    get_jwt,
    create_access_token,
    set_refresh_cookies,
    unset_jwt_cookies,
)
from app.services.auth_service import AuthService
from app.models.user import User
from extensions import db

auth_bp = Blueprint('auth', __name__, url_prefix='/api/auth')


@auth_bp.route('/register', methods=['POST'])
def register():
    """
    POST /api/auth/register
    Public registration for artisans and buyers.
    Rejects admin registration attempts.
    """
    data = request.get_json(silent=True) or {}
    response_data, status_code = AuthService.register_user(data)

    response = make_response(jsonify(response_data), status_code)

    # If registration succeeded, attach HttpOnly refresh token cookie
    if status_code == 201 and 'refresh_token' in response_data:
        refresh_token = response_data['refresh_token']
        set_refresh_cookies(response, refresh_token)

    return response


@auth_bp.route('/login', methods=['POST'])
def login():
    """
    POST /api/auth/login
    Authenticates user and returns an access token in the response payload
    while setting the refresh token in a secure HttpOnly cookie.
    """
    data = request.get_json(silent=True) or {}
    response_data, status_code = AuthService.login_user(data)

    response = make_response(jsonify(response_data), status_code)

    if status_code == 200 and 'refresh_token' in response_data:
        refresh_token = response_data['refresh_token']
        set_refresh_cookies(response, refresh_token)

    return response


@auth_bp.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    """
    POST /api/auth/refresh
    Generates a new access token using the valid, unrevoked refresh token.
    Accepts refresh token via HttpOnly cookie or Authorization header.
    """
    current_user_id = get_jwt_identity()
    user = db.session.get(User, current_user_id)

    if not user:
        return jsonify({
            'status': 'error',
            'error': 'Unauthorized',
            'message': 'User no longer exists.'
        }), 401

    if not user.is_active:
        return jsonify({
            'status': 'error',
            'error': 'Forbidden',
            'message': 'Your account has been deactivated. Please contact support.'
        }), 403

    additional_claims = {'role': user.role, 'email': user.email}
    new_access_token = create_access_token(
        identity=str(user.id),
        additional_claims=additional_claims
    )

    return jsonify({
        'status': 'success',
        'access_token': new_access_token,
        'user': user.to_dict()
    }), 200


@auth_bp.route('/logout', methods=['POST'])
@jwt_required()
def logout():
    """
    POST /api/auth/logout
    Revokes the current JWT access token (and refresh token if provided),
    and clears refresh cookies.
    """
    jwt_payload = get_jwt()
    # Read refresh token from cookie or request body if available
    refresh_token_cookie = request.cookies.get(
        current_app.config.get('JWT_REFRESH_COOKIE_NAME', 'refresh_token_cookie')
    )
    req_data = request.get_json(silent=True) or {}
    refresh_token = refresh_token_cookie or req_data.get('refresh_token')

    result, status_code = AuthService.logout_tokens(jwt_payload, refresh_token)
    response = make_response(jsonify(result), status_code)
    unset_jwt_cookies(response)

    return response


@auth_bp.route('/me', methods=['GET'])
@jwt_required()
def get_me():
    """
    GET /api/auth/me
    Retrieves the authenticated user's profile and role.
    """
    current_user_id = get_jwt_identity()
    result, status_code = AuthService.get_user_profile(current_user_id)
    return jsonify(result), status_code
