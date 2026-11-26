"""
Centralized extensions initialization for the Flask application.
Prevents circular imports when extensions are imported by models or routes.
"""
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager
from flask_cors import CORS

db = SQLAlchemy()
jwt = JWTManager()
cors = CORS()

