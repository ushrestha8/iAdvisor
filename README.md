# iAdvisor: AI-Powered Academic Risk Detection

> Flags students who are at risk of failing a course *early*, explains **why**, and drafts a personalized outreach email for their advisor in one click.

**[▶ Try the live demo](https://iadvisor-demo.onrender.com)** · no sign-up, all students are fictional


> The demo runs on a free server that sleeps when idle, so the first visit can take about a minute to load.

![iAdvisor dashboard](docs/screenshot-dashboard.png)


**Tech:** React 19 · Vite · Recharts · Flask · SQLAlchemy · scikit-learn (Random Forest) · category_encoders · LLM email drafting (OpenAI-compatible API) · Docker · Render

---

## Why I built it

Advisors usually find out a student is struggling after midterm grades come in, when it's often too late to help. LMS data (logins, clicks, submissions) shows warning signs weeks earlier. iAdvisor turns that data into a ranked list of students who need a check-in, plus the specific reason for each one.

Presented at a university research symposium; a paper with a faculty mentor is in progress.

## What it does

- **Risk prediction:** a Random Forest model scores each student/course pair and labels it **High** (≥ 70%), **Medium** (≥ 40%), or **Low** risk.
- **Explains the "why":** compares each student to the course's peer averages and names the gap: *Low Exam Scores*, *Low Canvas Engagement*, or *Missing Assignments*.
- **One-click intervention email:** an LLM drafts a short, empathetic email that names the problem area and links the student to book an advising appointment. If no AI key is set, a rule-based template is used, so the app never breaks.
- **Advisor dashboard:** risk breakdown charts, searchable student directory, per-student profile across all enrolled courses, and intervention status tracking (Pending → Emailed → Meeting Set → Resolved).
- **Bulk CSV upload:** score a whole roster at once; re-uploading updates existing records instead of duplicating them.

## Architecture

```
React + Vite (frontend/)            Flask REST API (backend/)
┌───────────────────────┐   HTTP   ┌──────────────────────────────┐
│ Dashboard  (Recharts) │ ───────▶ │ /api/predict                 │──▶ Random Forest (.joblib)
│ Students directory    │          │ /api/students/bulk-upload    │──▶ Target encoder (course)
│ Student profile       │ ◀─────── │ /api/students[/<id>]         │──▶ Peer benchmarks (CSV)
│ Add student / CSV     │   JSON   │ /api/students/<id>/generate- │──▶ LLM (Groq by default)
└───────────────────────┘          │        email                 │
                                   └──────────────┬───────────────┘
                                                  ▼
                                        SQLite (local) / Postgres (deploy)
```

In production, one Docker container builds the React app and Flask serves it alongside the API, so the whole demo lives at a single URL.

## Public demo mode

Setting `DEMO_MODE=true` makes the app safe to share publicly:

- Starts from a fictional 40-row roster (`backend/model/sample_students.csv`) on every restart, plus a **Reset demo data** button
- AI emails are rate-limited (5 per visitor per hour, 100 per day) and cached, so a public link can't run up the API bill. Past the limit, visitors get a template email instead of an error
- Uploads are capped at 1 MB / 200 rows, and the database at 300 records
- Only the 7 courses the model was trained on are accepted; anything else gets a clear error instead of a made-up prediction

**Model features:** previous attempts, studied credits, average score, submission rate, total LMS clicks, target-encoded course code.

## Model

| | |
|---|---|
| Algorithm | Random Forest (100 trees, balanced class weights), scikit-learn 1.6.1 |
| Training data | Open University Learning Analytics Dataset (OULAD): 32,593 student-course records across 7 courses, mapped to JSU course codes |
| Target | At risk = final result of Fail or Withdrawn |
| Validation | 20% hold-out split grouped by student, so no student is in both train and test. Course encoder fit on training data only |
| Results | 92% accuracy · 90% recall and 95% precision on the at-risk class (6,519 test records) |

## Run it locally

**Requirements:** Python 3.11+ and Node.js 20.19+

```bash
# 1. Backend
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
copy .env.example .env         # Windows  (macOS/Linux: cp .env.example .env)
# optional: paste a free Groq key into .env for AI emails
python run.py                  # API runs on http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                    # app runs on http://localhost:5173 (calls to /api go to Flask)
```

Try it with the demo roster: **Add Student → Bulk Upload →** `backend/model/sample_students.csv`.

Or run exactly what's deployed, with Docker:

```bash
docker build -t iadvisor .
docker run -p 10000:10000 -e DEMO_MODE=true iadvisor   # open http://localhost:10000
```

To put your own copy online for free, see [DEPLOY.md](DEPLOY.md).

> All student names and emails in the demo data are fictional.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/status` | Health check, shows whether the model loaded |
| GET | `/api/config` | Demo mode flag, AI status, supported courses |
| GET | `/api/demo/sample.csv` | Download the fictional sample roster |
| POST | `/api/demo/reset` | Reset to the sample roster (demo mode only) |
| POST | `/api/predict` | Score one student in one course (creates or updates) |
| POST | `/api/students/bulk-upload` | Score a CSV roster |
| GET | `/api/students` | List all records |
| GET / DELETE | `/api/students/<student_id>` | Profile across courses / remove student |
| PATCH | `/api/students/<student_id>/status` | Update intervention status |
| POST | `/api/students/<id>/generate-email` | Draft an outreach email (LLM, or template fallback) |

## What I'd do next

- Add authentication so only advisors can see student data
- Retrain on only the first 4–6 weeks of data to measure true early-warning performance
- Pull engagement data directly from the Canvas API instead of CSV upload
- Show SHAP values for model-based explanations alongside the peer-benchmark reasons


## Author

Designed and built end to end by **Utsav Shrestha**: data pipeline and feature engineering, Random Forest model, Flask API, React dashboard, and LLM email drafting.

Research mentor: Dr. Arup Ghosh, Human-Technology Interaction Research (HTIR) Lab, Jacksonville State University. Presented at a university Student symposium with Nala Caldwell.

**Utsav Shrestha** · CS (Data Science), Jacksonville State University
[LinkedIn](https://www.linkedin.com/in/ushrestha8)
