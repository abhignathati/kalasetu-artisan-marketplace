"""
Application entry point.
Local dev: python app.py
Production WSGI: gunicorn -w 2 -b 0.0.0.0:$PORT app:app
"""
import os
from app import create_app

env_name = os.getenv('FLASK_ENV', 'development')
app = create_app(env_name)

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5000))
    host = os.getenv('HOST', '127.0.0.1')
    is_prod = env_name == 'production'
    debug = False if is_prod else os.getenv('FLASK_DEBUG', 'True').lower() in ('true', '1', 't')
    app.run(host=host, port=port, debug=debug)
