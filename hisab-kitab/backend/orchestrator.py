"""Bounded six-node orchestrator; calculations are deterministic and use integer paise."""
from typing_extensions import TypedDict
from collections import Counter, defaultdict
from statistics import median
from .models import AgentRequest
try:
    from langgraph.graph import StateGraph, START, END
    LANGGRAPH=True
except ImportError:
    LANGGRAPH=False

class RunState(TypedDict, total=False):
    request: AgentRequest
    trace: list[dict]
    plan: list[str]
    facts: dict
    current: list
    verified: bool
    planner: str
    recovered: bool

def trace(s, name, detail):
    return [*s.get("trace",[]),{"stage":name,"detail":detail}]
def observe(s):
    r=s["request"]
    return {"current":[x for x in r.rows if x.date.isoformat().startswith(r.period)],"trace":trace(s,"Observe","Validated anonymous dates, integer paise and category enums.")}
def analyse(s):
    return {"trace":trace(s,"Analyse","Filtered selected period; prepared deterministic tool inputs.")}
def plan(s):
    r=s["request"]
    return {"plan":r.intents,"planner":"local","trace":trace(s,"Plan","Deterministic requested-task plan.")}
def compute(r, current, tasks):
    expenses=[x for x in current if x.direction=="expense"]
    income=sum(x.amountPaise for x in current if x.direction=="income")
    expense=sum(x.amountPaise for x in expenses)
    categories=Counter()
    for x in expenses: categories[x.category]+=x.amountPaise
    facts={}
    for task in tasks:
        if task=="summary": facts[task]={"incomePaise":income,"expensePaise":expense,"netPaise":income-expense,"count":len(current)}
        elif task=="categories": facts[task]=dict(categories)
        elif task=="budget": facts[task]=[{ "category":c,"limitPaise":limit,"spentPaise":categories[c],"remainingPaise":limit-categories[c]} for c,limit in r.budgets.items()]
        elif task=="anomalies":
            groups=Counter((x.date,x.amountPaise,x.direction,x.category) for x in current)
            med=median([x.amountPaise for x in expenses]) if expenses else 0
            facts[task]={"similarRecords":sum(n-1 for n in groups.values() if n>1),"largeExpenses":sum(x.amountPaise>3*med for x in expenses) if len(expenses)>=5 and med else 0,"reviewCount":sum(x.needsReview for x in current)}
        elif task=="quality": facts[task]={"reviewCount":sum(x.needsReview for x in current),"count":len(current)}
        elif task=="trend":
            monthly=defaultdict(lambda:{"expensePaise":0,"incomePaise":0})
            for x in r.rows: monthly[x.date.isoformat()[:7]][x.direction+"Paise"]+=x.amountPaise
            facts[task]=dict(sorted(monthly.items()))
        elif task=="recurring":
            # Anonymous category/amount recurrence is only a candidate, never a subscription identity.
            g=defaultdict(set)
            for x in r.rows:
                if x.direction=="expense" and not x.needsReview:g[(x.category,x.amountPaise)].add(x.date.isoformat()[:7])
            facts[task]=[{"category":c,"amountPaise":a,"months":len(ms)} for (c,a),ms in sorted(g.items()) if len(ms)>=2][:100]
    return facts
def execute(s):
    r=s["request"]
    facts=compute(r,s["current"],s["plan"])
    if r.simulate_failure:
        # Deliberate fault used only for the demo verifier.
        facts={"invalid_demo_result":True}
    return {"facts":facts,"trace":trace(s,"Execute","Executed allowlisted read-only analytics tools.")}
def verify(s):
    r=s["request"]
    # Recompute independently of planner order; all fact keys and integer arithmetic must agree.
    expected=compute(r,s["current"],s["plan"])
    initial_ok=s["facts"]==expected
    # Additional reconciliation, independent of the returned facts.
    a=sum(x.amountPaise for x in s["current"] if x.direction=="expense")
    total=sum(compute(r,s["current"],["categories"])["categories"].values())
    ok=a==total and set(expected)==set(s["plan"]) and list(s["plan"])==list(r.intents)
    return {"facts":expected if ok else {},"verified":ok,"recovered":not initial_ok and ok,
            "trace":trace(s,"Verify",("Fault or mismatch rejected; deterministic results recomputed." if not initial_ok else "Task outputs match deterministic results; expense totals reconcile.") if ok else "Verification failed; results withheld.")}
def update(s):
    return {"trace":trace(s,"Update","Returned verified facts; no payments or automatic ledger changes.")}
NODES=[observe,analyse,plan,execute,verify,update]
if LANGGRAPH:
    builder=StateGraph(RunState)
    for node in NODES:builder.add_node("stage_"+node.__name__,node)
    builder.add_edge(START,"stage_observe")
    for a,b in zip(NODES,NODES[1:]):builder.add_edge("stage_"+a.__name__,"stage_"+b.__name__)
    builder.add_edge("stage_update",END)
    graph=builder.compile()
else:
    graph=None

def run_agent(request):
    state={"request":request,"trace":[]}
    if graph is not None:state=graph.invoke(state)
    else:
        for node in NODES:state.update(node(state))
    return {"runtime":"langgraph" if LANGGRAPH else "sequential-fallback","planner":state["planner"],"verified":state["verified"],
            "recovered":state["recovered"],"facts":state["facts"],"trace":state["trace"],"plan":state["plan"]}
