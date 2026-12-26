import unittest
from unittest.mock import patch
try:
    from fastapi.testclient import TestClient
except (ImportError,RuntimeError):
    from asgi_client import TestClient
from backend.main import app, hits
from backend.models import AgentRequest
from backend.orchestrator import run_agent

PAYLOAD={"period":"2026-12","intents":["summary","categories","budget","anomalies","recurring","trend","quality"],"rows":[
 {"date":"2026-12-25","amountPaise":6000,"direction":"expense","category":"Food","needsReview":False},
 {"date":"2026-12-25","amountPaise":6000,"direction":"expense","category":"Food","needsReview":False},
 {"date":"2026-12-26","amountPaise":10000,"direction":"income","category":"Income","needsReview":False},
 {"date":"2026-11-26","amountPaise":6000,"direction":"expense","category":"Food","needsReview":False}],"budgets":{"Food":20000}}
class Tests(unittest.TestCase):
 def setUp(self):
    hits.clear()
    self.c=TestClient(app)
 def test_graph(self):
    r=run_agent(AgentRequest.model_validate(PAYLOAD))
    self.assertTrue(r["verified"])
    self.assertEqual(r["planner"],"local")
    self.assertEqual(r["facts"]["summary"]["expensePaise"],12000)
    self.assertEqual(r["facts"]["summary"]["netPaise"],-2000)
    self.assertEqual(r["facts"]["categories"]["Food"],12000)
    self.assertEqual(r["facts"]["anomalies"]["similarRecords"],1)
    self.assertEqual(len(r["trace"]),6)
    self.assertEqual(r["facts"]["recurring"][0]["months"],2)
 def test_fault_and_bad_plan(self):
    r=run_agent(AgentRequest.model_validate({**PAYLOAD,"simulate_failure":True}))
    self.assertEqual(r["planner"],"local")
    self.assertTrue(r["recovered"] and r["verified"])
 def test_api(self):
    r=self.c.post("/api/agent/run",json=PAYLOAD)
    self.assertEqual(r.status_code,200)
    self.assertTrue(r.json()["verified"])
    self.assertEqual(r.headers["cache-control"],"no-store")
    self.assertEqual(self.c.get("/").status_code,200)
    self.assertEqual(self.c.get("/js/app.js").status_code,200)
    for path in ["/.env","/.env.example","/backend/llm.py","/requirements.txt","/../.env"]:
        self.assertEqual(self.c.get(path).status_code,404)
 def test_unsafe_schema_and_origin(self):
    for raw in [{**PAYLOAD,"raw_query":"secret"},{**PAYLOAD,"rows":[{**PAYLOAD["rows"][0],"vpa":"private@upi"}]},{**PAYLOAD,"intents":["pay"]}]:
        r=self.c.post("/api/agent/run",json=raw)
        self.assertEqual(r.status_code,422)
        self.assertNotIn("private@upi",r.text)
    self.assertEqual(self.c.post("/api/agent/run",json=PAYLOAD,headers={"Origin":"https://evil.example"}).status_code,403)
 def test_provider_free(self):
    status=self.c.get("/api/status").json()
    self.assertEqual(status["planner"],"local")
    self.assertFalse(status["llmConfigured"])
 def test_requested_tools_only(self):
    r=run_agent(AgentRequest.model_validate({**PAYLOAD,"intents":["summary"]}))
    self.assertEqual(set(r["facts"]),{"summary"})
 def test_empty(self):
    r=run_agent(AgentRequest.model_validate({**PAYLOAD,"rows":[],"budgets":{}}))
    self.assertTrue(r["verified"]);self.assertEqual(r["facts"]["summary"]["count"],0)

if __name__=="__main__":unittest.main()
