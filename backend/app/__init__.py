from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import os

# Initialize the database object globally (but don't connect it to an app just yet)
db = SQLAlchemy()

def create_app():
    # Initialize the core Flask application
    app = Flask(__name__)
    
    # Enable CORS so your Vite React app can communicate with this API safely
    # 1. Get the Frontend URL from Render environment variables
    # Default to localhost for development
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:5173")

    # 2. Configure CORS to allow your specific frontend
    CORS(app, resources={
        r"/api/*": {
            "origins": [frontend_url],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
            "allow_headers": ["Content-Type", "Authorization"]
        }
    })
    
    # Configure the SQLite database
    # This tells SQLAlchemy to create a file named 'students.db' in our backend folder
    database_url = os.environ.get("DATABASE_URL", "sqlite:///students.db")
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)
    
    app.config['SQLALCHEMY_DATABASE_URI'] = database_url
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    
    # Bind the database object to our Flask app
    db.init_app(app)
    
    # New: import and register our API routes
    from app.routes import api
    app.register_blueprint(api, url_prefix='/api')
    
    return app