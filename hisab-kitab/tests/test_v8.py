import unittest
from backend.conversation import run_conversation
from test_conversation import req

class V8(unittest.TestCase):
    def test_reminders(self):
        out=run_conversation(req("Remind me about upcoming bills"))
        self.assertTrue(out["verified"]);self.assertIn("reminders",out["results"][0])
    def test_replan(self):
        out=run_conversation(req("Show expenses in January 1999"))
        self.assertTrue(out["verified"])
    def test_weekly(self):
        out=run_conversation(req("Weekly spending chart"))
        self.assertEqual(out["plan"]["calls"][0]["group"],"week")
