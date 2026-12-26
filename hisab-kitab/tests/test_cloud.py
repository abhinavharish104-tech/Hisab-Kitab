import unittest
import time
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch
from asgi_client import TestClient
from backend.main import app,hits,slots,MAX_IN_FLIGHT
from backend.conversation import run_conversation
from test_conversation import ROWS

def payload(amount):
    return {"period":"2026-12","question":"Show my expenses this month",
            "rows":[dict(ROWS[4],amountPaise=amount)],"budgets":{}}

class CloudTests(unittest.TestCase):
    def setUp(self):
        hits.clear()
        self.c=TestClient(app)
    def test_8_simultaneous_isolated_sessions(self):
        gate=Barrier(8)
        def task(i):
            gate.wait(timeout=10)
            r=self.c.post("/api/copilot/run",json=payload((i+1)*100),
                          headers={"X-HK-Session":"session-"+str(i)})
            return i,r
        start=time.perf_counter()
        with ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(task,range(8)))
        for i,r in results:
            self.assertEqual(r.status_code,200)
            self.assertTrue(r.json()["verified"])
            self.assertIn("INR %s.00"%(i+1), " ".join(r.json()["results"][0]["lines"]))
        print("Eight isolated concurrent requests: %.3f s total (in-process)"%(time.perf_counter()-start))
    def test_backpressure(self):
        for _ in range(MAX_IN_FLIGHT):self.assertTrue(slots.acquire(blocking=False))
        try:
            r=self.c.post("/api/copilot/run",json=payload(100))
            self.assertEqual(r.status_code,503)
            self.assertEqual(r.headers["retry-after"],"3")
        finally:
            for _ in range(MAX_IN_FLIGHT):slots.release()
        self.assertEqual(self.c.post("/api/copilot/run",json=payload(100)).status_code,200)
    def test_oversize_and_cross_site(self):
        r=self.c.post("/api/copilot/run",json=payload(100),headers={"Content-Length":"2000001"})
        self.assertEqual(r.status_code,413)
        r=self.c.post("/api/copilot/run",json=payload(100),headers={"Sec-Fetch-Site":"cross-site"})
        self.assertEqual(r.status_code,403)
        self.assertEqual(self.c.get("/",headers={"Host":"evil.example"}).status_code,400)
    def test_rate_limit(self):
        for _ in range(30):
            self.assertEqual(self.c.post("/api/copilot/run",json=payload(100),
               headers={"X-HK-Session":"fixed-demo-session"}).status_code,200)
        self.assertEqual(self.c.post("/api/copilot/run",json=payload(100),
           headers={"X-HK-Session":"fixed-demo-session"}).status_code,429)
        self.assertEqual(self.c.post("/api/copilot/run",json=payload(100),
           headers={"X-HK-Session":"second-demo-session"}).status_code,200)
