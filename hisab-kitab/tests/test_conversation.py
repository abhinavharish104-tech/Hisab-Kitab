import asyncio
import json
import os
import unittest
from unittest.mock import patch
from backend.conversation import ConversationRequest, Tool, Plan, local_plan, run_conversation
from backend.main import app, hits
from asgi_client import TestClient
from pydantic import ValidationError

ROWS=[
 {"date":"2026-09-01","amountPaise":2400000,"direction":"income","category":"Income","needsReview":False,"purpose":"stipend"},
 {"date":"2026-09-02","amountPaise":6000,"direction":"expense","category":"Food","needsReview":False,"purpose":"pani puri"},
 {"date":"2026-10-02","amountPaise":12000,"direction":"expense","category":"Food","needsReview":False,"purpose":"pani puri"},
 {"date":"2026-11-02","amountPaise":18000,"direction":"expense","category":"Food","needsReview":False,"purpose":"lunch"},
 {"date":"2026-12-02","amountPaise":6000,"direction":"expense","category":"Other","needsReview":False,"purpose":"pani puri"},
 {"date":"2026-12-03","amountPaise":20000,"direction":"expense","category":"Education","needsReview":False,"purpose":"books"},
]
def req(q,**kw):
    return ConversationRequest.model_validate({"question":q,"period":"2026-12","rows":ROWS,"budgets":{},**kw})
class TestConversation(unittest.TestCase):
    def test_chart_and_followup(self):
        r=run_conversation(req("Compare expenses over the past four months as a bar chart"))
        self.assertTrue(r["verified"]);self.assertEqual(len(r["trace"]),6)
        c=r["results"][0]["chart"];self.assertEqual(c["labels"],["2026-09","2026-10","2026-11","2026-12"])
        self.assertEqual(c["values"],[6000,12000,18000,26000])
        p=r["plan"]["calls"][0]
        follow=run_conversation(req("Make it a line chart",previous=p))
        self.assertEqual(follow["results"][0]["chart"]["values"],c["values"])
        self.assertEqual(follow["results"][0]["chart"]["type"],"line")
    def test_purpose_and_edit(self):
        r=run_conversation(req("How much did I spend on pani puri this month?"))
        self.assertIn("INR 60.00",r["results"][0]["lines"][-1])
        r=run_conversation(req("Change my INR 60 pani puri transaction to Food"))
        self.assertEqual(r["results"][0]["proposal"]["row_index"],4)
        self.assertEqual(r["results"][0]["proposal"]["to_category"],"Food")
        self.assertEqual(ROWS[4]["category"],"Other")
        r=run_conversation(req("Change pani puri to Food",rows=ROWS+[ROWS[4]]))
        self.assertIsNone(r["results"][0]["proposal"])
    def test_monthly_budget_and_forecast(self):
        r=run_conversation(req("Create a budget for next month"))
        p=r["results"][0]["proposal"]
        self.assertEqual(p["period"],"2027-01")
        self.assertEqual(sum(p["limits"].values()),(12000+18000+26000+1)//3)
        r=run_conversation(req("Plan a budget for next month of INR 1000"))
        self.assertEqual(sum(r["results"][0]["proposal"]["limits"].values()),100000)
        self.assertIsNone(run_conversation(req("Forecast next month"))["results"][0]["proposal"])
    def test_scenario_and_http(self):
        r=run_conversation(req("What if I reduce Education spending by 10%?"))
        self.assertIsNone(r["results"][0]["proposal"])
        self.assertEqual(r["results"][0]["chart"]["values"],[20000,18000])
        hits.clear(); c=TestClient(app)
        raw=req("Compare all months as a line chart").model_dump(mode="json")
        res=c.post("/api/copilot/run",json=raw)
        self.assertEqual(res.status_code,200);self.assertTrue(res.json()["verified"])
        self.assertEqual(c.get("/js/copilot.js").status_code,200)
        self.assertEqual(c.post("/api/copilot/run",json={**raw,"question":"my OTP is 123456"}).status_code,422)
        self.assertEqual(c.post("/api/copilot/run",json=raw,headers={"Origin":"https://evil.example"}).status_code,403)
        self.assertEqual(c.get("/.env").status_code,404)
    def test_empty_and_privacy(self):
        r=run_conversation(req("Create a budget for next month",rows=[]))
        self.assertIsNone(r["results"][0]["proposal"])
        for q in ["my OTP is 123456","send money","user@upi","buy stocks"]:
            with self.assertRaises(ValidationError):req(q)
        with self.assertRaises(ValidationError):
            req("summary",rows=[dict(ROWS[0],purpose="account number 123456789")])
    def test_no_remote_provider(self):
        with patch.dict("os.environ",{"GEMINI_API_KEY":""}):
            r=run_conversation(req("Show my expenses",allow_model=True))
        self.assertEqual(r["planner"],"local")
        self.assertIsNone(r["results"][0]["proposal"])

if __name__=="__main__":unittest.main()

