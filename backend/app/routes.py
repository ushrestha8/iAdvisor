import os
from flask import Blueprint, jsonify, request, current_app, send_file
from app import db
from app.models import Student
from app.engine import (
    SAMPLE_CSV_PATH, known_courses, model_ready, score_and_upsert,
)
from app import demo
import pandas as pd
from dotenv import load_dotenv
load_dotenv()

# Any OpenAI-compatible chat API works. The original build used GPT-4o through
# GitHub Models, which GitHub retired on 2026-07-30. The default is now Groq
# (free tier, OpenAI-compatible). Swap provider by changing these env vars.
AI_BASE_URL = os.environ.get("AI_BASE_URL", "https://api.groq.com/openai/v1")
AI_MODEL = os.environ.get("AI_MODEL", "llama-3.3-70b-versatile")
NAVIGATE_URL = "https://jsu.navigate.eab.com/"

_client = None


def ai_api_key():
    return os.environ.get("AI_API_KEY") or os.environ.get("GROQ_API_KEY")


def get_ai_client():
    """Create the OpenAI client only when a token exists.

    Creating it at import time crashed the whole API when .env was missing.
    Without a token the app still works and falls back to template emails.
    """
    global _client
    token = ai_api_key()
    if not token:
        return None
    if _client is None:
        from openai import OpenAI
        _client = OpenAI(base_url=AI_BASE_URL, api_key=token, timeout=30)
    return _client


# Remember drafted emails so repeat clicks don't spend more AI calls
_email_cache = {}

api = Blueprint('api', __name__)


def is_demo():
    return current_app.config.get('DEMO_MODE', False)


def visitor_key():
    return request.remote_addr or "unknown"


def over_record_cap(new_records=1):
    return is_demo() and Student.query.count() + new_records > demo.MAX_RECORDS


# ==========================================
# API ROUTES
# ==========================================

@api.route('/status', methods=['GET'])
def status():
    return jsonify({
        "message": "API is online (V2 Course Engine)",
        "model_loaded": model_ready()
    })


@api.route('/config', methods=['GET'])
def config():
    """Tells the frontend whether to show the demo banner and AI status."""
    return jsonify({
        "demo_mode": is_demo(),
        "ai_email_enabled": bool(ai_api_key()),
        "ai_model": AI_MODEL if ai_api_key() else None,
        "supported_courses": sorted(known_courses()),
        "limits": {
            "max_records": demo.MAX_RECORDS,
            "max_upload_rows": demo.MAX_UPLOAD_ROWS,
            "ai_emails_per_hour": demo.AI_EMAILS_PER_VISITOR_PER_HOUR,
        } if is_demo() else None,
    })


@api.route('/demo/sample.csv', methods=['GET'])
def download_sample_csv():
    """Fictional roster visitors can download and re-upload to try bulk scoring."""
    return send_file(SAMPLE_CSV_PATH, mimetype='text/csv',
                     as_attachment=True, download_name='iadvisor_sample_students.csv')


@api.route('/demo/reset', methods=['POST'])
def reset_demo():
    if not is_demo():
        return jsonify({"error": "Reset is only available in demo mode"}), 403
    if not demo.reset_per_visitor.allow(visitor_key()):
        return jsonify({"error": "Too many resets. Please wait a bit."}), 429
    count = demo.seed_demo_data(reset=True)
    _email_cache.clear()
    return jsonify({"message": f"Demo data reset ({count} fictional records)."}), 200


@api.route('/students', methods=['GET'])
def get_all_students():
    """Retrieves all student records for the main directory."""
    students = Student.query.all()
    return jsonify({
        "message": "Students retrieved successfully",
        "students": [s.to_dict() for s in students]
    }), 200


@api.route('/students/<string:student_id>', methods=['GET', 'DELETE', 'OPTIONS'])
def handle_single_student(student_id):
    if request.method == 'OPTIONS':
        return jsonify({}), 200

    records = Student.query.filter_by(student_id=student_id).all()
    if not records:
        return jsonify({"error": "Student not found"}), 404

    if request.method == 'GET':
        # Holistic risk across all enrolled courses
        risk_levels = [r.risk_label for r in records]
        overall_risk = "High" if "High" in risk_levels else "Medium" if "Medium" in risk_levels else "Low"
        return jsonify({"student": {
            "student_id": records[0].student_id,
            "name": records[0].name,
            "email": records[0].email,
            "overall_risk": overall_risk,
            "courses": [r.to_dict() for r in records]
        }}), 200

    # DELETE
    try:
        for record in records:
            db.session.delete(record)
        db.session.commit()
        return jsonify({"message": f"Student {student_id} successfully deleted!"}), 200
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to delete student from database"}), 500


@api.route('/predict', methods=['POST', 'OPTIONS'])
def predict_and_add_student_course():
    if request.method == 'OPTIONS':
        return jsonify({}), 200
    data = request.get_json(silent=True) or {}

    if not model_ready():
        return jsonify({"error": "Model offline"}), 500

    if not str(data.get('student_id') or '').strip():
        return jsonify({"error": "Student ID is required"}), 400

    code_module = str(data.get('code_module', 'CS201')).strip()
    if code_module not in known_courses():
        return jsonify({"error": f"Unknown course '{code_module}'. Supported courses: {', '.join(sorted(known_courses()))}"}), 400

    if over_record_cap():
        return jsonify({"error": f"The demo is full ({demo.MAX_RECORDS} records). Use 'Reset demo data' to start fresh."}), 429

    record, _ = score_and_upsert(data)
    db.session.commit()
    return jsonify({"message": "Student analysis complete", "student": record.to_dict()}), 201


@api.route('/students/<int:id>/generate-email', methods=['POST'])
def generate_intervention_email(id):
    student = db.get_or_404(Student, id)

    cache_key = (student.id, student.risk_reason, student.average_score, student.total_lms_clicks)
    if cache_key in _email_cache:
        return jsonify({"email": _email_cache[cache_key], "source": "ai"}), 200

    client = get_ai_client()
    notice = None
    if client is None:
        notice = "AI drafting is turned off on this server, so this is a template email."
    elif is_demo() and not demo.ai_email_per_visitor.allow(visitor_key()):
        notice = (f"You've used this demo's {demo.AI_EMAILS_PER_VISITOR_PER_HOUR} AI drafts for the hour, "
                  "so this is a template email.")
    elif is_demo() and not demo.ai_email_global.allow("all"):
        notice = "The demo's daily AI limit is reached, so this is a template email."

    if notice:
        return jsonify({"email": demo.template_email(student, NAVIGATE_URL),
                        "source": "template", "notice": notice}), 200

    prompt = f"""
    Advisor Context: Drafting a student intervention.
    Student: {student.name} in {student.code_module}.
    Risk Reason: {student.risk_reason}.
    Stats: {student.average_score}% score, {student.total_lms_clicks} clicks.

    Instructions:
    1. Be empathetic. Mention {student.risk_reason} as the area we can improve.
    2. Direct them to schedule a meeting via JSU Navigate: {NAVIGATE_URL}
    3. Keep it under 100 words. Do not include a subject line.
    4. Make it sound human as possible
    """

    try:
        response = client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model=AI_MODEL,
            temperature=0.7,
            max_tokens=250,
        )
        email = response.choices[0].message.content
        _email_cache[cache_key] = email
        return jsonify({"email": email, "source": "ai"}), 200
    except Exception as e:
        print(f"❌ AI email failed: {e}")
        # Never leave the visitor with nothing: fall back to the template
        return jsonify({"email": demo.template_email(student, NAVIGATE_URL), "source": "template",
                        "notice": "The AI service didn't respond, so this is a template email."}), 200


@api.route('/students/bulk-upload', methods=['POST'])
def bulk_upload_students():
    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files['file']
    if not file.filename.lower().endswith('.csv'):
        return jsonify({"error": "Only .csv files are allowed"}), 400

    if not model_ready():
        return jsonify({"error": "V2 Model not loaded on server"}), 500

    try:
        df = pd.read_csv(file)
    except Exception as e:
        return jsonify({"error": f"Could not read CSV: {str(e)}"}), 400

    required = {'student_id', 'code_module'}
    missing = required - set(df.columns)
    if missing:
        return jsonify({"error": f"CSV is missing columns: {', '.join(sorted(missing))}"}), 400

    if is_demo() and len(df) > demo.MAX_UPLOAD_ROWS:
        return jsonify({"error": f"The demo accepts up to {demo.MAX_UPLOAD_ROWS} rows per upload."}), 400

    try:
        added_count, updated_count, skipped = 0, 0, []
        courses = known_courses()

        for _, row in df.iterrows():
            row = row.to_dict()
            student_id = str(row.get('student_id'))
            code_module = str(row.get('code_module', 'CS201')).strip()
            if code_module not in courses:
                skipped.append(f"{student_id} ({code_module})")
                continue

            record, created = score_and_upsert(row)
            if created:
                if over_record_cap(0):
                    db.session.rollback()
                    return jsonify({"error": f"The demo is full ({demo.MAX_RECORDS} records). Use 'Reset demo data' to start fresh."}), 429
                added_count += 1
            else:
                updated_count += 1
            db.session.flush()

        db.session.commit()
        return jsonify({
            "message": "Bulk process complete!",
            "added": added_count,
            "updated": updated_count,
            "skipped": skipped
        }), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"CSV Processing failed: {str(e)}"}), 500


@api.route('/students/<string:student_id>/status', methods=['PATCH', 'OPTIONS'])
def update_student_status(student_id):
    if request.method == 'OPTIONS':
        return jsonify({}), 200

    records = Student.query.filter_by(student_id=student_id).all()
    if not records:
        return jsonify({"error": "Student not found"}), 404

    data = request.get_json(silent=True) or {}
    new_status = data.get('intervention_status')
    allowed = {"Pending", "Emailed", "Meeting Set", "Resolved"}

    if new_status in allowed:
        for record in records:
            record.intervention_status = new_status
        db.session.commit()
        return jsonify({"message": "Status updated successfully"}), 200

    return jsonify({"error": "No valid status provided"}), 400
