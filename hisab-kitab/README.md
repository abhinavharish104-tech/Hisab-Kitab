# Hisab Kitab V8: Agentic UPI Spend Copilot (GENISYS '27, PS-01)

## Where the API key goes
- Local: copy `.env.example` to `.env`, set `GEMINI_API_KEY=your_key`.
- Vercel: Project > Settings > Environment Variables > add `GEMINI_API_KEY`, then redeploy.
Never put the key in code, `public/` or GitHub.

## Run and check
    pip install -r requirements.txt python-dotenv
    python -m dotenv run -- python -m backend.gemini      # checks the key
    uvicorn backend.main:app --env-file .env              # http://127.0.0.1:8000

## Deploy
Push this folder to GitHub, import it in Vercel, add the variable, deploy.

## Privacy
Gemini receives the question text, selected month and previous tool name. Ledger rows are not sent to it.
Use synthetic data only; free-tier prompts may be used by Google to improve its products.

Gemini chat receives your question, recent chat and monthly/category/note totals. Payee names and IDs are not included.
