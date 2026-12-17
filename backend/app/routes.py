import os
import joblib
from flask import Blueprint, jsonify, request
from app import db
from app.models import Student
import numpy as np
from openai import OpenAI
import pandas as pd
from dotenv import load_dotenv
load_dotenv()

GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN")

# Initialize the AI Client using your GitHub Azure endpoint
ENDPOINT = "https://models.inference.ai.azure.com"

client = OpenAI(base_url=ENDPOINT, api_key=GITHUB_TOKEN)

# Create a "Blueprint" - a way to group our API routes together
api = Blueprint('api', __name__)

# ==========================================
# 🚀 VERSION 2: MODEL LOADING
# ==========================================
base_dir = os.path.abspath(os.path.dirname(__file__))
v2_model_path = os.path.join(base_dir, '..', 'model', 'iadvisor_v2_model.joblib')
v2_encoder_path = os.path.join(base_dir, '..', 'model', 'iadvisor_course_encoder.joblib')
benchmark_path = os.path.join(base_dir, '..', 'model', 'course_benchmarks.csv')

try:
    rf_model_v2 = joblib.load(v2_model_path)
    course_encoder_v2 = joblib.load(v2_encoder_path)
    benchmarks_df = pd.read_csv(benchmark_path)
    print("✅ V2 Engine & Benchmarks loaded successfully!")
except Exception as e:
    print(f"⚠️ Startup Error: {e}")
    rf_model_v2, course_encoder_v2, benchmarks_df = None, None, None

# ==========================================
# HELPER: XAI REASONING LOGIC
# ==========================================
def get_risk_reason(student_data, course_code):
    if benchmarks_df is None: 
        print("⚠️ Warning: benchmarks_df is None. CSV did not load.")
        return "General Performance"
    
    try:
        # 1. Strip whitespace to prevent "CS201 " mismatch errors
        clean_code = str(course_code).strip()
        
        # 2. Check if the course actually exists in the dataframe BEFORE using .iloc[0]
        matching_rows = benchmarks_df[benchmarks_df['code_module'] == clean_code]
        if matching_rows.empty:
            print(f"⚠️ XAI Error: '{clean_code}' not found in course_benchmarks.csv")
            return "Course Not Benchmarked"
            
        peer_avg = matching_rows.iloc[0]
        
        # 3. Force floats to prevent String vs Float comparison crashes
        reasons = []
        if float(student_data.get('average_score', 0)) < float(peer_avg['avg_score_peer']):
            reasons.append("Low Exam Scores")
            
        if float(student_data.get('total_lms_clicks', 0)) < float(peer_avg['avg_clicks_peer']):
            reasons.append("Low Canvas Engagement")
            
        if float(student_data.get('submission_rate', 0)) < float(peer_avg['avg_subs_peer']):
            reasons.append("Missing Assignments")
            
        return ", ".join(reasons) if reasons else "Historical Course Difficulty"
        
    except Exception as e:
        # 4. PRINT THE EXACT ERROR TO THE TERMINAL!
        print(f"❌ XAI Reason Crash for {course_code}: {str(e)}")
        return "Performance Monitoring"

# ==========================================
# API ROUTES
# ==========================================

@api.route('/status', methods=['GET'])
def status():
    return jsonify({
        "message": "API is online (V2 Course Engine)", 
        "model_loaded": rf_model_v2 is not None
    })

@api.route('/students', methods=['GET'])
def get_all_students():
    """Retrieves all student records for the main directory."""
    students = Student.query.all()
    # Ensure the to_dict() in models.py includes all new fields!
    students_list = [student.to_dict() for student in students]
    return jsonify({
        "message": "Students retrieved successfully",
        "students": students_list
    }), 200

# ==========================================
# NEW COMBINED GET/DELETE ROUTE FOR PROFILES
# ==========================================
@api.route('/students/<string:student_id>', methods=['GET', 'DELETE', 'OPTIONS'])
def handle_single_student(student_id):
    # Handle Browser Preflight Checks (CORS)
    if request.method == 'OPTIONS':
        return jsonify({}), 200 
        
    # HANDLE PROFILE VIEWING (The GET Request)
    if request.method == 'GET':
        records = Student.query.filter_by(student_id=student_id).all()
        if not records:
            return jsonify({"error": "Student not found"}), 404

        # Calculate holistic risk across all their enrolled courses
        risk_levels = [r.risk_label for r in records]
        overall_risk = "High" if "High" in risk_levels else "Medium" if "Medium" in risk_levels else "Low"

        student_data = {
            "student_id": records[0].student_id,
            "name": records[0].name,
            "email": records[0].email,
            "overall_risk": overall_risk,
            "courses": [r.to_dict() for r in records]
        }
        return jsonify({"student": student_data}), 200

    # HANDLE REMOVING STUDENTS (The DELETE Request)
    if request.method == 'DELETE':
        records = Student.query.filter_by(student_id=student_id).all()
        if not records:
            return jsonify({"error": "Student not found"}), 404
            
        try:
            for record in records:
                db.session.delete(record)
            db.session.commit()
            return jsonify({"message": f"Student {student_id} successfully deleted!"}), 200
        except Exception as e:
            db.session.rollback() 
            import traceback
            traceback.print_exc()
            return jsonify({"error": "Failed to delete student from database"}), 500


@api.route('/predict', methods=['POST', 'OPTIONS'])
def predict_and_add_student_course():
    if request.method == 'OPTIONS': return jsonify({}), 200
    data = request.get_json()
    
    # 1. Extract & Calculate Features
    student_id = str(data.get('student_id'))
    code_module = data.get('code_module', 'CS201')
    submitted = int(data.get('assessments_submitted', 0))
    total_possible = int(data.get('total_possible_assessments', 1))
    
    # Avoid division by zero
    submission_rate = float(submitted / max(total_possible, 1))
    
    avg_score = float(data.get('average_score', 0.0))
    clicks = int(data.get('total_lms_clicks', 0))
    prev_attempts = int(data.get('num_of_prev_attempts', 0))
    credits = int(data.get('studied_credits', 60))

    if not rf_model_v2: return jsonify({"error": "Model offline"}), 500

    # 2. ML Inference
    df_enc = pd.DataFrame({'code_module': [code_module]})
    course_encoded = float(course_encoder_v2.transform(df_enc).iloc[0, 0])
    
    # Order must match Colab: [Attempts, Credits, Score, Rate, Clicks, Encoded]
    features = np.array([[prev_attempts, credits, avg_score, submission_rate, clicks, course_encoded]])
    prob = rf_model_v2.predict_proba(features)[0][1]
    risk_label = "High" if prob >= 0.70 else "Medium" if prob >= 0.40 else "Low"

    # 3. UPSERT LOGIC: Update existing or create new
    record = Student.query.filter_by(student_id=student_id, code_module=code_module).first()
    if not record:
        record = Student(student_id=student_id, code_module=code_module)
        db.session.add(record)

    # 4. Populate Fields
    record.name = data.get('name')
    record.email = data.get('email')
    record.num_of_prev_attempts = prev_attempts
    record.studied_credits = credits
    record.average_score = avg_score
    record.total_lms_clicks = clicks
    record.assessments_submitted = submitted
    record.total_possible_assessments = total_possible
    record.submission_rate = submission_rate
    record.risk_label = risk_label
    record.risk_probability = round(float(prob), 4)
    record.risk_reason = get_risk_reason(record.__dict__, code_module)
    
    # Get benchmark for UI
    if benchmarks_df is not None:
        try:
            record.peer_avg_score = float(benchmarks_df[benchmarks_df['code_module'] == code_module]['avg_score_peer'].iloc[0])
        except:
            record.peer_avg_score = 70.0 # Safe fallback

    db.session.commit()
    return jsonify({"message": "Student analysis complete", "student": record.to_dict()}), 201


@api.route('/students/<int:id>/generate-email', methods=['POST'])
def generate_intervention_email(id):
    student = Student.query.get_or_404(id)
    
    # JSU Deep Links
    navigate_url = "https://jsu.navigate.eab.com/"
    
    prompt = f"""
    Advisor Context: Drafting a student intervention. 
    Student: {student.name} in {student.code_module}.
    Risk Reason: {student.risk_reason}. 
    Stats: {student.average_score}% score, {student.total_lms_clicks} clicks.

    Instructions:
    1. Be empathetic. Mention {student.risk_reason} as the area we can improve.
    2. Direct them to schedule a meeting via JSU Navigate: {navigate_url}
    3. Keep it under 100 words. Do not include a subject line.
    4. Make it sound human as possible
    """

    try:
        response = client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model="gpt-4o",
            temperature=0.7
        )
        return jsonify({"email": response.choices[0].message.content}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@api.route('/students/bulk-upload', methods=['POST'])
def bulk_upload_students():
    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400
    
    file = request.files['file']
    if not file.filename.endswith('.csv'):
        return jsonify({"error": "Only .csv files are allowed"}), 400

    if not rf_model_v2 or not course_encoder_v2:
        return jsonify({"error": "V2 Model not loaded on server"}), 500

    try:
        df = pd.read_csv(file)
        added_count = 0
        updated_count = 0
        
        for _, row in df.iterrows():
            # 1. Extract & Normalize Data
            student_id = str(row.get('student_id'))
            code_module = str(row.get('code_module', 'CS201')).strip()
            
            # Calculate Rate (Avoid division by zero)
            submitted = int(row.get('assessments_submitted', 0))
            total_possible = int(row.get('total_possible_assessments', 1))
            submission_rate = float(submitted / max(total_possible, 1))

            avg_score = float(row.get('average_score', 0.0))
            clicks = int(row.get('total_lms_clicks', 0))
            prev_attempts = int(row.get('num_of_prev_attempts', 0))
            credits = int(row.get('studied_credits', 60))

            # 2. ML Inference
            df_input = pd.DataFrame({'code_module': [code_module]})
            course_encoded = float(course_encoder_v2.transform(df_input).iloc[0, 0])

            # Order: [Attempts, Credits, Score, Rate, Clicks, Encoded]
            features = np.array([[prev_attempts, credits, avg_score, submission_rate, clicks, course_encoded]])
            prob = rf_model_v2.predict_proba(features)[0][1]
            risk_label = "High" if prob >= 0.70 else "Medium" if prob >= 0.40 else "Low"

            # 3. UPSERT: Check if record exists for this specific student + course
            record = Student.query.filter_by(student_id=student_id, code_module=code_module).first()
            
            if not record:
                record = Student(student_id=student_id, code_module=code_module)
                db.session.add(record)
                added_count += 1
            else:
                updated_count += 1

            # 4. Map values to Model
            record.name = str(row.get('name'))
            record.email = str(row.get('email'))
            record.num_of_prev_attempts = prev_attempts
            record.studied_credits = credits
            record.average_score = avg_score
            record.total_lms_clicks = clicks
            record.assessments_submitted = submitted
            record.total_possible_assessments = total_possible
            record.submission_rate = submission_rate
            record.risk_label = risk_label
            record.risk_probability = round(float(prob), 4)
            
            # Generate automated reason using the benchmark logic
            record.risk_reason = get_risk_reason(record.__dict__, code_module)
            
            # Get Benchmark for UI
            if benchmarks_df is not None:
                try:
                    record.peer_avg_score = float(benchmarks_df[benchmarks_df['code_module'] == code_module]['avg_score_peer'].iloc[0])
                except:
                    record.peer_avg_score = 70.0

        db.session.commit()
        return jsonify({
            "message": f"Bulk process complete!",
            "added": added_count,
            "updated": updated_count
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

    data = request.get_json()
    new_status = data.get('intervention_status')

    if new_status:
        # Update the status for ALL of their courses
        for record in records:
            record.intervention_status = new_status
        db.session.commit()
        return jsonify({"message": "Status updated successfully"}), 200
        
    return jsonify({"error": "No status provided"}), 400