"""
Health check routes for backend and PostgreSQL database connectivity.
"""
from datetime import datetime, timezone
import time
from flask import Blueprint, jsonify, current_app
from sqlalchemy import text
from extensions import db

health_bp = Blueprint('health', __name__, url_prefix='/api')

# Track process start time for uptime reporting
START_TIME = time.time()


@health_bp.route('/health', methods=['GET'])
def backend_health():
    """
    GET /api/health
    Basic application health check confirming Flask server is operational.
    """
    uptime_seconds = round(time.time() - START_TIME, 2)
    return jsonify({
        'status': 'healthy',
        'service': 'artisan-marketplace-backend',
        'version': '1.0.0',
        'uptime_seconds': uptime_seconds,
        'timestamp': datetime.now(timezone.utc).isoformat(),
        'message': 'Flask backend is running smoothly'
    }), 200


@health_bp.route('/db-health', methods=['GET'])
def database_health():
    """
    GET /api/db-health
    Tests active PostgreSQL connectivity by executing a live query through SQLAlchemy.
    """
    timestamp = datetime.now(timezone.utc).isoformat()
    try:
        # Execute test query using SQLAlchemy text()
        start = time.perf_counter()
        result = db.session.execute(text('SELECT 1 AS alive, current_database() AS db_name, version() AS pg_version;')).mappings().first()
        query_duration_ms = round((time.perf_counter() - start) * 1000, 2)

        return jsonify({
            'status': 'healthy',
            'database': 'connected',
            'database_name': result['db_name'] if result else 'unknown',
            'query_latency_ms': query_duration_ms,
            'timestamp': timestamp,
            'message': 'PostgreSQL connection verified successfully'
        }), 200

    except Exception as exc:
        current_app.logger.error('Database health check failed: %s', exc, exc_info=True)
        # Avoid leaking full database URI, credentials, or internal details in production
        show_details = current_app.debug or current_app.testing
        error_msg = str(exc).split('\n')[0] if show_details and str(exc) else 'Database connection failed.'
        payload = {
            'status': 'unhealthy',
            'database': 'disconnected',
            'error': 'Could not connect to PostgreSQL database.',
            'timestamp': timestamp,
        }
        if show_details:
            payload['details'] = error_msg
            payload['hint'] = 'Check PostgreSQL service status and database connection configuration.'
        return jsonify(payload), 503

