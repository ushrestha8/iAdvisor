# Put iAdvisor online (free) so anyone can try it

Time: about 20 minutes. Cost: $0. You need a GitHub account and a Render account.

The result is one link, like `https://iadvisor-demo.onrender.com`, that opens the full app with fictional students. Recruiters can click around, draft emails and upload a CSV without installing anything.

---

## 1. Push the code to GitHub

You got this project as a zip that already has git history inside (2 commits: your original code, then the demo changes).

```bash
# Windows PowerShell or Git Bash, inside the unzipped iAdvisor folder
git branch -M main
git remote add origin https://github.com/ushrestha8/iAdvisor.git
git push -u origin main
```

Before pushing, run `git status` and confirm no `.env`, `venv` or `node_modules` are listed. The `.gitignore` already blocks them.

## 2. (Optional) Get a free AI key for email drafting

GitHub Models, which the original version used for GPT-4o, was retired by GitHub on July 30, 2026, so the old `GITHUB_TOKEN` no longer works.

- Go to https://console.groq.com/keys, sign in, and create a key.
- Keep it somewhere safe. **Never** put it in a file you commit.

Skip this step if you like. Without a key, the "Draft Intervention Email" button still works and uses a built-in template.

## 3. Deploy on Render

1. Go to https://dashboard.render.com and sign up with your GitHub account.
2. Click **New → Blueprint**, and pick the `iAdvisor` repo. Render reads `render.yaml` and sets everything up (Docker, free plan, `DEMO_MODE=true`).
3. When it asks for `AI_API_KEY`, paste your Groq key, or leave it blank.
4. Click **Apply**. The first build takes about 5 to 10 minutes.
5. When it says **Live**, open the URL. You should see a blue "Live demo" bar on top and 27 fictional course records.

Quick checks:
- `https://<your-url>/api/status` shows `"model_loaded": true`
- Open a High-risk student → **Draft Intervention Email** produces a draft
- **Add Student** → download the sample CSV → upload it → it says "updated 40"

## 4. Use the link

- Put it at the top of the README (replace `https://your-render-url.onrender.com`).
- Add it to your resume project line, your portfolio project card and LinkedIn Featured.

## Things to know about the free plan

- The server **sleeps after 15 minutes** with no visitors. The next visit takes about a minute to wake it up. That's why the README warns about it. Open the link yourself a minute before an interview or a career fair.
- Data **resets** every time it sleeps or redeploys. That's intended for a demo: every visitor starts clean.
- Everyone shares one demo database. If someone deletes all the students, anyone can click **Reset demo data**.
- AI emails are limited to 5 per visitor per hour and 100 per day, so a shared link can't run up your Groq usage.

## Change settings later

Render dashboard → your service → **Environment**:

| Variable | What it does |
|---|---|
| `DEMO_MODE` | `true` = fictional data, reset button, limits |
| `AI_API_KEY` | AI key; remove it to switch to template emails |
| `AI_MODEL` | default `llama-3.3-70b-versatile` |
| `AI_BASE_URL` | any OpenAI-compatible API (default Groq) |
| `DEMO_AI_EMAILS_PER_HOUR` / `DEMO_AI_EMAILS_PER_DAY` | AI limits |
