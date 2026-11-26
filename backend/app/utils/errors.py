"""
Error formatting helpers to prevent leaking internal stack traces or DB details in production.
"""
from flask import current_app


def safe_error_message(public_message: str, exc: Exception = None) -> str:
    """
    Logs the full exception server-side and returns a safe error message.
    In debug/testing mode, includes exception details for local diagnostics.
    In production (DEBUG=False), returns only the sanitized public_message.
    """
    if exc is not None:
        try:
            current_app.logger.error("%s: %s", public_message, exc, exc_info=True)
        except Exception:
            pass
        if current_app.debug or current_app.testing:
            return f"{public_message}: {str(exc)}"
    return public_message
