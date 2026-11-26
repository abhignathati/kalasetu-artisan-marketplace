"""
Authentication service implementing core business logic for user management,
password hashing, JWT issuance, and server-side token revocation.
"""
from datetime import datetime, timezone
from flask_jwt_extended import create_access_token, create_refresh_token, decode_token
from app.models.user import User
from app.models.artisan_profile import ArtisanProfile
from app.models.token_blocklist import TokenBlocklist
from app.utils.validators import (
    validate_email,
    validate_password,
    validate_phone,
    validate_registration_role,
)
from extensions import db


class AuthService:
    """Authentication and identity operations."""

    @staticmethod
    def register_user(data: dict) -> tuple[dict, int]:
        """
        Registers a new user (artisan or buyer).
        Rejects public admin registration attempts.
        """
        if not data or not isinstance(data, dict):
            return {'status': 'error', 'message': 'Invalid request body.'}, 400

        # 1. Validate full name
        full_name = str(data.get('full_name', '')).strip()
        if not full_name:
            return {'status': 'error', 'message': 'Full name is required.'}, 400
        if len(full_name) > 150:
            return {'status': 'error', 'message': 'Full name must not exceed 150 characters.'}, 400

        # 2. Validate email
        valid_email, clean_email_or_msg = validate_email(data.get('email', ''))
        if not valid_email:
            return {'status': 'error', 'message': clean_email_or_msg}, 400
        clean_email = clean_email_or_msg

        # 3. Check for duplicate email (case-insensitive)
        existing_user = User.query.filter(db.func.lower(User.email) == clean_email).first()
        if existing_user:
            return {
                'status': 'error',
                'error': 'Conflict',
                'message': 'An account with this email address already exists.'
            }, 409

        # 4. Validate password
        valid_pass, pass_err = validate_password(data.get('password', ''))
        if not valid_pass:
            return {'status': 'error', 'message': pass_err}, 400

        # 5. Validate role (NEVER permit 'admin' through public registration)
        valid_role, clean_role_or_msg = validate_registration_role(data.get('role', 'artisan'))
        if not valid_role:
            return {'status': 'error', 'message': clean_role_or_msg}, 400
        role = clean_role_or_msg

        # 6. Validate optional phone
        valid_phone, clean_phone = validate_phone(data.get('phone_number', ''))
        if not valid_phone:
            return {'status': 'error', 'message': clean_phone}, 400

        # Check duplicate phone if provided
        if clean_phone:
            existing_phone = User.query.filter_by(phone_number=clean_phone).first()
            if existing_phone:
                return {
                    'status': 'error',
                    'error': 'Conflict',
                    'message': 'An account with this phone number already exists.'
                }, 409

        # 7. Validate preferred language
        lang = str(data.get('preferred_language', 'en')).strip().lower()
        if lang not in ('en', 'hi', 'te'):
            lang = 'en'

        try:
            # Create user entity
            user = User(
                email=clean_email,
                full_name=full_name,
                phone_number=clean_phone if clean_phone else None,
                role=role,
                preferred_language=lang
            )
            user.set_password(data.get('password'))
            db.session.add(user)
            db.session.flush()  # Generate user.id

            # If registered as artisan, initialize artisan profile record
            if role == 'artisan':
                craft_category = str(data.get('craft_category', '')).strip() or None
                state = str(data.get('state', '')).strip() or None
                district = str(data.get('district', '')).strip() or None
                craft_type = str(data.get('craft_type', '')).strip() or None
                profile = ArtisanProfile(
                    user_id=user.id,
                    craft_category=craft_category,
                    state=state,
                    district=district,
                    craft_type=craft_type,
                    onboarding_completed=False,
                    voice_onboarding_completed=False
                )
                db.session.add(profile)
            elif role == 'buyer':
                from app.models.recommendation import BuyerPreference
                state = str(data.get('state', '')).strip()
                pref_states = [state] if state else []
                buyer_pref = BuyerPreference(
                    buyer_id=user.id,
                    preferred_states=pref_states,
                    preferred_languages=[lang]
                )
                db.session.add(buyer_pref)

            db.session.commit()

            # Generate tokens with user identity and claims
            additional_claims = {'role': user.role, 'email': user.email}
            access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
            refresh_token = create_refresh_token(identity=str(user.id), additional_claims=additional_claims)

            return {
                'status': 'success',
                'message': f'Account created successfully as {role}.',
                'user': user.to_dict(),
                'access_token': access_token,
                'refresh_token': refresh_token
            }, 201

        except Exception as exc:
            db.session.rollback()
            return {'status': 'error', 'message': 'Failed to complete registration. Please try again.'}, 500

    @staticmethod
    def login_user(data: dict) -> tuple[dict, int]:
        """
        Authenticates a user with email and password.
        Returns user details, access token, and refresh token.
        """
        if not data or not isinstance(data, dict):
            return {'status': 'error', 'message': 'Invalid request payload.'}, 400

        email = str(data.get('email', '')).strip().lower()
        password = str(data.get('password', ''))

        if not email or not password:
            return {'status': 'error', 'message': 'Email and password are required.'}, 400

        user = User.query.filter(db.func.lower(User.email) == email).first()

        # Constant-time comparison to prevent timing attacks
        if not user or not user.check_password(password):
            return {
                'status': 'error',
                'error': 'Unauthorized',
                'message': 'Invalid email address or password.'
            }, 401

        if not user.is_active:
            return {
                'status': 'error',
                'error': 'Forbidden',
                'message': 'Your account has been deactivated. Please contact support.'
            }, 403

        additional_claims = {'role': user.role, 'email': user.email}
        access_token = create_access_token(identity=str(user.id), additional_claims=additional_claims)
        refresh_token = create_refresh_token(identity=str(user.id), additional_claims=additional_claims)

        return {
            'status': 'success',
            'message': 'Logged in successfully.',
            'user': user.to_dict(),
            'access_token': access_token,
            'refresh_token': refresh_token
        }, 200

    @staticmethod
    def revoke_token(jti: str, token_type: str, expires_at: datetime, user_id=None) -> None:
        """Add a token identifier to the revocation blocklist."""
        try:
            blocked = TokenBlocklist(
                jti=jti,
                token_type=token_type,
                user_id=user_id,
                expires_at=expires_at
            )
            db.session.add(blocked)
            db.session.commit()
        except Exception:
            db.session.rollback()

    @staticmethod
    def logout_tokens(access_jwt_payload: dict, refresh_token_raw: str = None) -> tuple[dict, int]:
        """
        Revokes both access token and refresh token server-side.
        """
        try:
            # 1. Revoke access token
            if access_jwt_payload:
                access_jti = access_jwt_payload.get('jti')
                access_exp = datetime.fromtimestamp(access_jwt_payload.get('exp'), timezone.utc)
                sub = access_jwt_payload.get('sub')
                if access_jti and access_exp:
                    AuthService.revoke_token(access_jti, 'access', access_exp, sub)

            # 2. Revoke refresh token if provided
            if refresh_token_raw:
                try:
                    refresh_payload = decode_token(refresh_token_raw)
                    refresh_jti = refresh_payload.get('jti')
                    refresh_exp = datetime.fromtimestamp(refresh_payload.get('exp'), timezone.utc)
                    refresh_sub = refresh_payload.get('sub')
                    if refresh_jti and refresh_exp:
                        AuthService.revoke_token(refresh_jti, 'refresh', refresh_exp, refresh_sub)
                except Exception:
                    pass  # Expired or already invalid

            return {'status': 'success', 'message': 'Logged out successfully.'}, 200
        except Exception:
            return {'status': 'error', 'message': 'Logout encountered an issue, session ended.'}, 200

    @staticmethod
    def get_user_profile(user_id: str) -> tuple[dict, int]:
        """Fetches the authenticated user profile."""
        user = db.session.get(User, user_id)
        if not user:
            return {'status': 'error', 'message': 'User not found.'}, 404
        if not user.is_active:
            return {
                'status': 'error',
                'error': 'Forbidden',
                'message': 'Your account has been deactivated. Please contact support.'
            }, 403
        return {'status': 'success', 'user': user.to_dict()}, 200
