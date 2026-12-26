# Architecture
Browser (CSV sanitiser, local ledger) -> FastAPI -> LangGraph: Observe, Analyse, Plan, Execute, Verify, Update
- Plan: Gemini picks up to 3 tools (structured JSON, validated). Rule-based fallback on failure.
- Execute: the orchestrator delegates to tool modules (Analysis, Budget, Recurring-payments, Data-quality, Categorisation, Reminder).
- Re-plan: empty results widen the period and run again.
- Gemini categoriser: sends unclear note text only; user approves. Payee names are not sent to it.
- Verify: recompute and reconcile; withhold results on mismatch.
- Update: changes need explicit user approval. No payment tools.
