from app import db
from datetime import datetime

class Student(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.String(50), nullable=False)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), nullable=False)
    
    # Universal Course Context
    code_module = db.Column(db.String(50), nullable=False)
    
    # ML Model Features
    num_of_prev_attempts = db.Column(db.Integer, nullable=False, default=0)
    studied_credits = db.Column(db.Integer, nullable=False, default=60)
    average_score = db.Column(db.Float, nullable=False, default=0.0)
    total_lms_clicks = db.Column(db.Integer, nullable=False, default=0)
    
    # Submission Rate Components
    assessments_submitted = db.Column(db.Integer, default=0)
    total_possible_assessments = db.Column(db.Integer, default=1) 
    submission_rate = db.Column(db.Float, default=0.0) 

    # Prediction Outputs & XAI Insights
    risk_label = db.Column(db.String(20))
    risk_probability = db.Column(db.Float)
    risk_reason = db.Column(db.String(255)) # Explains "Why" (e.g., "Low Engagement")
    
    # Benchmarking
    peer_avg_score = db.Column(db.Float, default=70.0) # Course average for comparison

    # Status & Metadata
    intervention_status = db.Column(db.String(50), default="Pending")
    last_updated = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "student_id": self.student_id,
            "name": self.name,
            "email": self.email,
            "code_module": self.code_module,
            "num_of_prev_attempts": self.num_of_prev_attempts or 0,
            "studied_credits": self.studied_credits or 60,
            "average_score": self.average_score or 0.0,
            "assessments_submitted": self.assessments_submitted or 0,
            "total_possible_assessments": self.total_possible_assessments or 1,
            # SAFELY handle math rounding to prevent crashes
            "submission_rate": round(self.submission_rate, 2) if self.submission_rate is not None else 0.0,
            "total_lms_clicks": self.total_lms_clicks or 0,
            "risk_label": self.risk_label or "Low",
            "risk_probability": round(self.risk_probability, 4) if self.risk_probability is not None else 0.0,
            "risk_reason": self.risk_reason or "General Performance",
            "peer_avg_score": self.peer_avg_score or 72.0,
            "intervention_status": self.intervention_status or "Pending"
        }