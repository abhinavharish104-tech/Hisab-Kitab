import json,unittest
from unittest.mock import patch
from backend import gemini
from backend.conversation import run_conversation
from test_conversation import req

def reply(tool):
    call=dict(tool=tool,chart="pie",group="category",metric="expense",scope="selected",category="any")
    return {"candidates":[{"content":{"parts":[{"text":json.dumps({"calls":[call]})}]}}]}

class GeminiTests(unittest.TestCase):
    def setUp(self):
        e=patch.dict("os.environ",{"GEMINI_API_KEY":"test-only"});e.start();self.addCleanup(e.stop)
    def ask(self):
        return run_conversation(req("Show expenses by category").model_copy(update={"allow_model":True}))
    def test_plan_used_without_ledger_rows(self):
        with patch.object(gemini,"_post",return_value=reply("aggregate")) as post:
            out=self.ask()
        self.assertEqual(out["planner"],"gemini");self.assertTrue(out["verified"])
        self.assertNotIn("amountPaise",json.dumps(post.call_args[0][0]["contents"]))
    def test_failure_falls_back(self):
        with patch.object(gemini,"_post",side_effect=TimeoutError):
            out=self.ask()
        self.assertEqual(out["planner"],"local");self.assertTrue(out["verified"])
