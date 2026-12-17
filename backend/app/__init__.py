from flask import Flask, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
import os

# Initialize the database object globally (but don't connect it to an app just yet)
db = SQLAlchemy()

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# Built React app (created by `npm run build`, or by the Dockerfile)
FRONTEND_DIST = os.environ.get(
    "FRONTEND_DIST", os.path.join(BACKEND_DIR, '..', 'frontend', 'dist')
)


def env_flag(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


def create_app():
    app = Flask(__name__, static_folder=None)

    # On Render (and most hosts) the app sits behind one proxy. This makes
    # request.remote_addr the visitor's real IP, which the rate limits rely on.
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1)

    # Public demo mode: fictional seed data, AI usage limits, size caps.
    app.config['DEMO_MODE'] = env_flag("DEMO_MODE")

    # Reject uploads bigger than 1 MB (a 200-student CSV is ~15 KB)
    app.config['MAX_CONTENT_LENGTH'] = 1 * 1024 * 1024

    # CORS is only needed when the frontend runs on a different address than
    # the API (local development). In production both are served from here.
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:5173")
    CORS(app, resources={
        r"/api/*": {
            "origins": [frontend_url, "http://localhost:5173", "http://127.0.0.1:5173"],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
            "allow_headers": ["Content-Type", "Authorization"]
        }
    })

    database_url = os.environ.get("DATABASE_URL", "sqlite:///students.db")
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)

    app.config['SQLALCHEMY_DATABASE_URI'] = database_url
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

    db.init_app(app)

    from app.routes import api
    app.register_blueprint(api, url_prefix='/api')

    with app.app_context():
        db.create_all()
        if app.config['DEMO_MODE']:
            # Every start (deploy, restart, wake-up) begins from the same
            # clean, fictional roster.
            from app.demo import seed_demo_data
            seed_demo_data(reset=True)
        print("✅ Database tables verified/created.")

    # ---- Serve the built React app (single URL for the whole demo) ----
    if os.path.isdir(FRONTEND_DIST):
        @app.route('/', defaults={'path': ''})
        @app.route('/<path:path>')
        def frontend(path):
            if path.startswith('api/'):
                return {"error": "Not found"}, 404
            full = os.path.join(FRONTEND_DIST, path)
            if path and os.path.isfile(full):
                return send_from_directory(FRONTEND_DIST, path)
            # Client-side routes like /students/1001 all load index.html
            return send_from_directory(FRONTEND_DIST, 'index.html')

    return app
