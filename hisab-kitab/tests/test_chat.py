import unittest
from unittest.mock import patch
from asgi_client import TestClient
from backend import gemini
from backend.main import app,hits

class ChatTests(unittest.TestCase):
    def test_answer(self):
        hits.clear()
        reply={"candidates":[{"content":{"parts":[{"text":"Plan less for food."}]}}]}
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test"}),patch.object(gemini,"_post",return_value=reply):
            r=TestClient(app).post("/api/chat",json={"question":"How should I plan next month?","data":"{}"})
        self.assertEqual(r.json()["answer"],"Plan less for food.")
