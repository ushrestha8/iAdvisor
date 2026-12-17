"""Public demo helpers: seed data, simple rate limits, and a no-AI email fallback.

Demo mode is on when the DEMO_MODE environment variable is "true". It keeps a
public link safe to share:
  * the database starts from a fictional roster (backend/model/sample_students.csv)
  * GPT-4o emails are rate limited per visitor and per day, so nobody can burn
    through the API token; past the limit a template email is returned instead
  * uploads and total records are capped
"""
import os
import threading
import time
from collections import defaultdict, deque

import pandas as pd

from app import db
from app.models import Student
from app.engine import SAMPLE_CSV_PATH, known_courses, model_ready, score_and_upsert

# ---- Limits (override with environment variables if needed) ----
MAX_RECORDS = int(os.environ.get("DEMO_MAX_RECORDS", 300))
MAX_UPLOAD_ROWS = int(os.environ.get("DEMO_MAX_UPLOAD_ROWS", 200))
AI_EMAILS_PER_VISITOR_PER_HOUR = int(os.environ.get("DEMO_AI_EMAILS_PER_HOUR", 5))
AI_EMAILS_PER_DAY = int(os.environ.get("DEMO_AI_EMAILS_PER_DAY", 100))
RESETS_PER_VISITOR_PER_HOUR = 10


def seed_demo_data(reset=True):
    """Load the fictional sample roster and score it with the real model."""
    if not model_ready():
        print("⚠️ Demo seed skipped: model not loaded")
        return 0
    if reset:
        Student.query.delete()
        db.session.commit()
    df = pd.read_csv(SAMPLE_CSV_PATH)
    courses = known_courses()
    count = 0
    for _, row in df.iterrows():
        if str(row.get('code_module')).strip() not in courses:
            continue
        score_and_upsert(row.to_dict())
        count += 1
    db.session.commit()
    print(f"🌱 Demo data seeded: {count} fictional course records")
    return count


class RateLimiter:
    """In-memory sliding-window limiter. Good enough for a single small server."""

    def __init__(self, limit, window_seconds):
        self.limit = limit
        self.window = window_seconds
        self.hits = defaultdict(deque)
        self.lock = threading.Lock()

    def allow(self, key):
        now = time.time()
        with self.lock:
            q = self.hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                return False
            q.append(now)
            return True


ai_email_per_visitor = RateLimiter(AI_EMAILS_PER_VISITOR_PER_HOUR, 3600)
ai_email_global = RateLimiter(AI_EMAILS_PER_DAY, 24 * 3600)
reset_per_visitor = RateLimiter(RESETS_PER_VISITOR_PER_HOUR, 3600)


def template_email(student, navigate_url):
    """A rule-based email used when AI is off or the demo's AI limit is reached."""
    first_name = (student.name or "there").split()[0]
    reasons = [r.strip() for r in (student.risk_reason or "").split(",") if r.strip()]
    tips = {
        "Low Exam Scores": "your recent exam scores have dipped",
        "Low Canvas Engagement": "you haven't been on Canvas as much lately",
        "Missing Assignments": "a few assignments haven't been turned in yet",
    }
    focus = [tips[r] for r in reasons if r in tips]
    if focus:
        focus_text = focus[0] if len(focus) == 1 else ", ".join(focus[:-1]) + (", and " if len(focus) > 2 else " and ") + focus[-1]
        middle = f"I noticed that in {student.code_module} {focus_text}, and I'd love to help you get back on track."
    else:
        middle = f"I wanted to check in on how {student.code_module} is going for you this term."
    return (
        f"Hi {first_name},\n\n"
        f"I hope your semester is going well. {middle} "
        f"A lot of students hit a rough patch at this point, and a short conversation usually helps.\n\n"
        f"Could you book a quick meeting with me here: {navigate_url}\n\n"
        f"Looking forward to talking,\nYour Advisor"
    )
