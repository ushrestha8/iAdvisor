"""Risk engine: loads the Random Forest model and scores one student/course record.

Used by the API routes (single add + CSV upload) and by the demo seeder, so all
three paths score students exactly the same way.
"""
import os
import joblib
import pandas as pd

from app import db
from app.models import Student

# ==========================================
# MODEL LOADING
# ==========================================
base_dir = os.path.abspath(os.path.dirname(__file__))
MODEL_DIR = os.path.join(base_dir, '..', 'model')
v2_model_path = os.path.join(MODEL_DIR, 'iadvisor_v2_model.joblib')
v2_encoder_path = os.path.join(MODEL_DIR, 'iadvisor_course_encoder.joblib')
benchmark_path = os.path.join(MODEL_DIR, 'course_benchmarks.csv')
SAMPLE_CSV_PATH = os.path.join(MODEL_DIR, 'sample_students.csv')

try:
    rf_model_v2 = joblib.load(v2_model_path)
    course_encoder_v2 = joblib.load(v2_encoder_path)
    benchmarks_df = pd.read_csv(benchmark_path)
    print("✅ V2 Engine & Benchmarks loaded successfully!")
except Exception as e:
    print(f"⚠️ Startup Error: {e}")
    rf_model_v2, course_encoder_v2, benchmarks_df = None, None, None


# Same names and order the model was trained with (rf_model_v2.feature_names_in_)
FEATURE_COLUMNS = ['num_of_prev_attempts', 'studied_credits', 'average_score',
                   'submission_rate', 'total_lms_clicks', 'course_encoded']


def model_ready():
    return rf_model_v2 is not None and course_encoder_v2 is not None


# ==========================================
# HELPER: SAFE NUMBER PARSING
# ==========================================
def to_num(value, default, cast=float):
    """Turn form/CSV input into a number. Blank or invalid values use the default."""
    try:
        if value is None or str(value).strip() == "" or str(value).strip().lower() == "nan":
            return default
        return cast(float(value))
    except (TypeError, ValueError):
        return default


def known_courses():
    return set(benchmarks_df['code_module']) if benchmarks_df is not None else set()


# ==========================================
# HELPER: XAI REASONING LOGIC
# ==========================================
def get_risk_reason(student_data, course_code):
    if benchmarks_df is None:
        return "General Performance"

    try:
        clean_code = str(course_code).strip()
        matching_rows = benchmarks_df[benchmarks_df['code_module'] == clean_code]
        if matching_rows.empty:
            return "Course Not Benchmarked"

        peer_avg = matching_rows.iloc[0]

        reasons = []
        if float(student_data.get('average_score', 0)) < float(peer_avg['avg_score_peer']):
            reasons.append("Low Exam Scores")
        if float(student_data.get('total_lms_clicks', 0)) < float(peer_avg['avg_clicks_peer']):
            reasons.append("Low Canvas Engagement")
        if float(student_data.get('submission_rate', 0)) < float(peer_avg['avg_subs_peer']):
            reasons.append("Missing Assignments")

        return ", ".join(reasons) if reasons else "Historical Course Difficulty"

    except Exception as e:
        print(f"❌ XAI Reason Crash for {course_code}: {str(e)}")
        return "Performance Monitoring"


def peer_avg_score(code_module):
    if benchmarks_df is not None:
        rows = benchmarks_df[benchmarks_df['code_module'] == code_module]
        if not rows.empty:
            return float(rows['avg_score_peer'].iloc[0])
    return 70.0


# ==========================================
# SCORE + SAVE ONE STUDENT/COURSE RECORD
# ==========================================
def score_and_upsert(data):
    """Score one student in one course and create or update its record.

    `data` is a dict (JSON body or CSV row). Returns (record, created).
    Caller must check the course is in known_courses() and commit the session.
    """
    student_id = str(data.get('student_id')).strip()
    code_module = str(data.get('code_module', 'CS201')).strip()

    submitted = to_num(data.get('assessments_submitted'), 0, int)
    total_possible = to_num(data.get('total_possible_assessments'), 1, int)
    submission_rate = float(submitted / max(total_possible, 1))  # avoid division by zero

    avg_score = to_num(data.get('average_score'), 0.0)
    clicks = to_num(data.get('total_lms_clicks'), 0, int)
    prev_attempts = to_num(data.get('num_of_prev_attempts'), 0, int)
    credits = to_num(data.get('studied_credits'), 60, int)

    # ML inference. Order must match training: [Attempts, Credits, Score, Rate, Clicks, Encoded]
    df_enc = pd.DataFrame({'code_module': [code_module]})
    course_encoded = float(course_encoder_v2.transform(df_enc).iloc[0, 0])
    features = pd.DataFrame([[prev_attempts, credits, avg_score, submission_rate, clicks, course_encoded]],
                            columns=FEATURE_COLUMNS)
    prob = float(rf_model_v2.predict_proba(features)[0][1])
    risk_label = "High" if prob >= 0.70 else "Medium" if prob >= 0.40 else "Low"

    # Upsert: update the existing student+course record or create a new one
    record = Student.query.filter_by(student_id=student_id, code_module=code_module).first()
    created = record is None
    if created:
        record = Student(student_id=student_id, code_module=code_module)
        db.session.add(record)

    record.name = str(data.get('name') or 'Unnamed Student').strip()[:100]
    record.email = str(data.get('email') or '').strip()[:120]
    record.num_of_prev_attempts = prev_attempts
    record.studied_credits = credits
    record.average_score = avg_score
    record.total_lms_clicks = clicks
    record.assessments_submitted = submitted
    record.total_possible_assessments = total_possible
    record.submission_rate = submission_rate
    record.risk_label = risk_label
    record.risk_probability = round(prob, 4)
    record.risk_reason = get_risk_reason({
        'average_score': avg_score,
        'total_lms_clicks': clicks,
        'submission_rate': submission_rate,
    }, code_module)
    record.peer_avg_score = peer_avg_score(code_module)

    return record, created
