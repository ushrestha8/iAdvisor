from app import create_app, db

# Create the application instance using our factory function
app = create_app()

with app.app_context():
        db.create_all()
        print("✅ Database tables verified/created.")

if __name__ == '__main__':
    # Start the server! 
    # debug=True means the server will auto-restart if we change any code
    app.run(debug=True, port=5000)