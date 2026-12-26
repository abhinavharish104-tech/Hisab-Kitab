"""Stateless demo: strict schemas, bounded work, optional private local model."""
from pathlib import Path
from collections import defaultdict, deque
from threading import Lock, BoundedSemaphore
from urllib.parse import urlsplit
import os
import re
import time
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.middleware.trustedhost import TrustedHostMiddleware
from .models import AgentRequest
from .conversation import ConversationRequest, run_conversation, SENSITIVE
from .models import StrictModel
from pydantic import Field
from .orchestrator import run_agent, LANGGRAPH
from . import gemini

ROOT=Path(__file__).resolve().parents[1]
IS_VERCEL=os.getenv("VERCEL")=="1"
def hostnames():
    hosts={"localhost","127.0.0.1","testserver","[::1]"}
    values=[os.getenv(k,"") for k in ("VERCEL_URL","VERCEL_PROJECT_PRODUCTION_URL","VERCEL_BRANCH_URL","RENDER_EXTERNAL_HOSTNAME")]
    values+=os.getenv("APP_ALLOWED_HOSTS","").split(",")
    for value in values:
        value=value.strip().lower()
        if re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?",value):
            hosts.add(value)
    return sorted(hosts)

app=FastAPI(title="Hisab Kitab Cloud Demo",docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=hostnames(),www_redirect=False)
MAX_BODY=2_000_000
WINDOW=60
SESSION_LIMIT=30
PEER_LIMIT=240
GLOBAL_LIMIT=360
MAX_IN_FLIGHT=12
hits=defaultdict(deque)
lock=Lock()
slots=BoundedSemaphore(MAX_IN_FLIGHT)
CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"

@app.middleware("http")
async def headers(request,call_next):
    response=await call_next(request)
    response.headers["X-Content-Type-Options"]="nosniff"
    response.headers["Referrer-Policy"]="no-referrer"
    response.headers["X-Frame-Options"]="DENY"
    response.headers["Content-Security-Policy"]=CSP
    if request.url.path.startswith("/api/"):response.headers["Cache-Control"]="no-store"
    elif request.url.path.startswith(("/css/","/js/")):response.headers["Cache-Control"]="public, max-age=3600, must-revalidate"
    else:response.headers["Cache-Control"]="no-cache"
    return response

@app.get("/api/status")
def status():
    model_ready=gemini.configured()
    return {"runtime":"langgraph" if LANGGRAPH else "sequential-fallback",
            "planner":"gemini" if model_ready else "local","llmConfigured":model_ready,"modelConfigured":model_ready,"cloudDemo":True,
            "privacy":"Synthetic/anonymized data only; minimized analytics, only the question text goes to Gemini if enabled; no server-side ledger storage.",
            "maxRows":10000,"maxBodyBytes":MAX_BODY}

@app.get("/")
def index():
    return FileResponse(ROOT/"frontend"/"index.html",media_type="text/html")

def throttle(request):
    # Session tag is a convenience for fair sharing, not proof of identity.
    # Peer/global counters stop unlimited fresh session tags within this process.
    peer=request.client.host if request.client else "unknown"
    token=request.headers.get("x-hk-session","")
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,80}",token):token="anonymous"
    keys=[(("session",peer,token),SESSION_LIMIT),(("peer",peer),PEER_LIMIT),(("global",),GLOBAL_LIMIT)]
    now=time.monotonic()
    with lock:
        if len(hits)>2048:
            for k in list(hits):
                if not hits[k] or now-hits[k][-1]>WINDOW:del hits[k]
            if len(hits)>2048:raise HTTPException(429,"Try again shortly",headers={"Retry-After":"60"})
        for key,limit in keys:
            q=hits[key]
            while q and now-q[0]>WINDOW:q.popleft()
            if len(q)>=limit:raise HTTPException(429,"Try again in a minute",headers={"Retry-After":"60"})
        for key,_ in keys:hits[key].append(now)

def same_origin(request):
    if request.headers.get("sec-fetch-site") not in (None,"same-origin","none"):return False
    origin=request.headers.get("origin")
    if origin is None:return True
    try:
        o=urlsplit(origin)
        h=urlsplit("//"+request.headers.get("host",""))
        # Hosting proxies can terminate HTTPS before invoking the app.
        if not o.hostname or o.hostname!=h.hostname or o.username or o.password or o.path or o.query or o.fragment:return False
        if o.scheme not in ("https","http"):return False
        if o.scheme=="http" and o.hostname not in ("localhost","127.0.0.1","testserver","::1"):return False
        return (o.port or (443 if o.scheme=="https" else 80))==(h.port or (443 if o.scheme=="https" else 80))
    except ValueError:return False

@app.post("/api/agent/run")
@app.post("/api/copilot/run")
async def agent(request:Request):
    if not same_origin(request):raise HTTPException(403,"Origin not allowed")
    if request.headers.get("content-type","").split(";")[0].strip().lower()!="application/json":raise HTTPException(415,"JSON required")
    if not slots.acquire(blocking=False):raise HTTPException(503,"Demo busy",headers={"Retry-After":"3"})
    try:
        throttle(request)
        content_length=request.headers.get("content-length")
        if content_length and (not content_length.isdigit() or int(content_length)>MAX_BODY):raise HTTPException(413,"Request too large")
        raw=bytearray()
        async for chunk in request.stream():
            if len(raw)+len(chunk)>MAX_BODY:raise HTTPException(413,"Request too large")
            raw.extend(chunk)
        schema=ConversationRequest if request.url.path=="/api/copilot/run" else AgentRequest
        try:model=schema.model_validate_json(raw)
        except (ValidationError,ValueError,TypeError):
            return JSONResponse({"detail":"Invalid or non-anonymous request schema."},status_code=422)
        finally:raw.clear()
        return await run_in_threadpool(run_conversation if schema is ConversationRequest else run_agent,model)
    finally:slots.release()

class Notes(StrictModel):
    notes: list[str] = Field(min_length=1,max_length=40)

@app.post("/api/categorise")
def categorise(body:Notes,request:Request):
    if not same_origin(request):raise HTTPException(403,"Origin not allowed")
    throttle(request)
    safe=[n for n in body.notes if len(n)<=100 and not SENSITIVE.search(n)]
    return {"categories":gemini.categorise(safe) if safe else {}}

class Turn(StrictModel):
    role: str = Field(pattern="^(user|assistant)$")
    text: str = Field(max_length=4000)
class Chat(StrictModel):
    question: str = Field(min_length=1,max_length=400)
    data: str = Field(min_length=2,max_length=30000)
    history: list[Turn] = Field(default_factory=list,max_length=6)

@app.post("/api/chat")
def chat(body:Chat,request:Request):
    if not same_origin(request):raise HTTPException(403,"Origin not allowed")
    throttle(request)
    if SENSITIVE.search(body.question):return {"answer":None}
    return {"answer":gemini.chat(body.question,body.data,[t.model_dump() for t in body.history])}

# Vercel serves public/ from its static asset network; local and container runs mount only assets.
if not IS_VERCEL:
    app.mount("/css",StaticFiles(directory=ROOT/"public"/"css"),name="css")
    app.mount("/js",StaticFiles(directory=ROOT/"public"/"js"),name="js")
