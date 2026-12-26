"""Tiny in-process ASGI test client for environments without httpx."""
import asyncio
import json as jsonlib
from urllib.parse import urlparse
class Response:
    def __init__(self,status,headers,body):
        self.status_code=status
        self.headers={k.decode():v.decode() for k,v in headers}
        self.text=body.decode(errors="replace")
    def json(self):return jsonlib.loads(self.text)
class TestClient:
    def __init__(self,app):self.app=app
    def get(self,path,headers=None):return self.request("GET",path,headers=headers)
    def post(self,path,json=None,headers=None):return self.request("POST",path,json,headers)
    def request(self,method,path,payload=None,headers=None):
        async def run():
            u=urlparse(path)
            body=jsonlib.dumps(payload).encode() if payload is not None else b""
            h={"host":"testserver","content-type":"application/json",**{k.lower():v for k,v in (headers or {}).items()}}
            scope={"type":"http","asgi":{"version":"3.0","spec_version":"2.4"},"http_version":"1.1","method":method,"scheme":"http","path":u.path,"raw_path":u.path.encode(),"query_string":u.query.encode(),"root_path":"","headers":[(k.encode(),v.encode()) for k,v in h.items()],"client":("127.0.0.1",12345),"server":("testserver",80)}
            messages=[];delivered=False
            async def receive():
                nonlocal delivered
                if not delivered:delivered=True;return {"type":"http.request","body":body,"more_body":False}
                await asyncio.Event().wait()
            async def send(m):messages.append(m)
            await asyncio.wait_for(self.app(scope,receive,send),timeout=20)
            start=next(m for m in messages if m["type"]=="http.response.start")
            data=b"".join(m.get("body",b"") for m in messages if m["type"]=="http.response.body")
            return Response(start["status"],start.get("headers",[]),data)
        return asyncio.run(run())

