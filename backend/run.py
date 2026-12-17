from app import create_app

# Create the application instance (tables are created inside create_app).
# Production: `gunicorn run:app`. Local: `python run.py`.
app = create_app()

if __name__ == '__main__':
    # debug=True auto-restarts the server when code changes (local only)
    app.run(debug=True, port=5000)
