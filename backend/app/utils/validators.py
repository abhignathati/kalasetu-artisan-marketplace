"""
Validation helpers for user credentials, roles, and artisan profiles.
Enforces strict server-side validation independent of frontend inputs.
"""
import re

EMAIL_REGEX = re.compile(r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$')
PHONE_REGEX = re.compile(r'^[+]?[0-9]{10,15}$')


def validate_email(email: str) -> tuple[bool, str]:
    """Validate email format."""
    if not email or not isinstance(email, str):
        return False, "Email address is required."
    clean_email = email.strip()
    if len(clean_email) > 255:
        return False, "Email address must not exceed 255 characters."
    if not EMAIL_REGEX.match(clean_email):
        return False, "Please provide a valid email address."
    return True, clean_email.lower()


def validate_password(password: str) -> tuple[bool, str]:
    """
    Validate password strength.
    Requires at least 8 characters and a mix of letters and digits.
    """
    if not password or not isinstance(password, str):
        return False, "Password is required."
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if len(password) > 128:
        return False, "Password must not exceed 128 characters."
    if not any(char.isalpha() for char in password):
        return False, "Password must contain at least one letter."
    if not any(char.isdigit() for char in password):
        return False, "Password must contain at least one number."
    return True, ""


def validate_phone(phone: str) -> tuple[bool, str]:
    """Validate phone number format (optional field)."""
    if not phone:
        return True, ""
    clean_phone = phone.strip()
    if not PHONE_REGEX.match(clean_phone):
        return False, "Please provide a valid 10-15 digit phone number."
    return True, clean_phone


def validate_registration_role(role: str) -> tuple[bool, str]:
    """
    Validates role selection for public registration.
    SECURITY RULE: 'admin' registration is NEVER permitted publicly.
    """
    if not role:
        return True, 'artisan'  # default role
    clean_role = role.strip().lower()
    if clean_role == 'admin':
        return False, "Administrator accounts cannot be created through public registration."
    if clean_role not in ('artisan', 'buyer'):
        return False, "Role must be either 'artisan' or 'buyer'."
    return True, clean_role


def is_valid_uuid(val) -> bool:
    """
    Validates if a given value is a well-formed UUID string or UUID instance.
    Prevents malformed string injection into PostgreSQL UUID columns.
    """
    if not val:
        return False
    import uuid
    try:
        uuid.UUID(str(val))
        return True
    except (ValueError, TypeError, AttributeError):
        return False


def validate_pagination(page_val, per_page_val, default_per_page: int = 10, max_per_page: int = 50) -> tuple[int, int]:
    """
    Validates and bounds pagination page and per_page parameters.
    Prevents negative offsets, zero divisions, or oversized denial-of-service queries.
    """
    try:
        page = max(1, int(page_val))
    except (ValueError, TypeError):
        page = 1

    try:
        per_page = min(max_per_page, max(1, int(per_page_val)))
    except (ValueError, TypeError):
        per_page = default_per_page

    return page, per_page
