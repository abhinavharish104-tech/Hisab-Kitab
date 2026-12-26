"""Validated conversational planning and deterministic expense-analysis tools."""
from __future__ import annotations
from collections import Counter, defaultdict
from datetime import date, timedelta
from statistics import median
from typing import Literal
import calendar
import re
from pydantic import Field, model_validator, ValidationError
from typing_extensions import TypedDict
from .models import LedgerRow, StrictModel, Category
from .orchestrator import LANGGRAPH
from . import gemini
if LANGGRAPH:
    from langgraph.graph import StateGraph, START, END

MONTH = r"^(19\d{2}|20\d{2}|2100)-(0[1-9]|1[0-2])$"
CATEGORIES = ["Food","Transport","Shopping","Bills","Entertainment","Health","Education","Other"]
SENSITIVE = re.compile(r"[@]|\d{6,}|\b(?:otp|pin|password|passcode|cvv|api[\s_-]*key|bearer|secret|ifsc|upi\s*id|account\s*(?:no|number)|send\s+money|transfer\s+money|pay\s+someone|buy\s+stocks|invest(?:ment|ing)?|gambl(?:e|ing)|betting)\b",re.I)
class ChatRow(LedgerRow):
    purpose: str = Field(max_length=100)
    @model_validator(mode="after")
    def purpose_safe(self):
        if SENSITIVE.search(self.purpose) or not re.fullmatch(r"[\w /'-]{1,100}",self.purpose):
            raise ValueError("unsafe purpose")
        return self

class Tool(StrictModel):
    tool: Literal["summary","aggregate","top","quality","recurring","budget_review","budget_proposal","forecast","scenario","edit_category","report","reminders"]
    start_month: str | None = Field(default=None,pattern=MONTH)
    end_month: str | None = Field(default=None,pattern=MONTH)
    exact_date: date | None = None
    category: Category | None = None
    purpose: str | None = Field(default=None,max_length=70)
    direction: Literal["expense","income","all"]="expense"
    amount_paise: int | None = Field(default=None,strict=True,ge=1,le=100_000_000_000)
    metric: Literal["expense","income","net","count"]="expense"
    group: Literal["category","month","purpose","day","week"]="category"
    chart: Literal["none","bar","line","pie"]="none"
    limit: int = Field(default=10,ge=1,le=50)
    target_month: str | None = Field(default=None,pattern=MONTH)
    target_total_paise: int | None = Field(default=None,ge=1,le=100_000_000_000,strict=True)
    new_category: Category | None = None
    reduction_percent: int | None = Field(default=None,ge=0,le=100,strict=True)
    @model_validator(mode="after")
    def check(self):
        if self.start_month and self.end_month and self.start_month>self.end_month:raise ValueError("month order")
        if self.purpose and (SENSITIVE.search(self.purpose) or not re.fullmatch(r"[\w /'-]{1,70}",self.purpose)):raise ValueError("unsafe purpose filter")
        if self.tool=="scenario" and self.reduction_percent is None:raise ValueError("scenario needs reduction percent")
        if self.tool=="edit_category" and (self.new_category not in CATEGORIES or not (self.amount_paise or self.exact_date or self.purpose)):raise ValueError("edit requires a selector and expense category")
        return self

class ConversationRequest(StrictModel):
    question: str = Field(min_length=1,max_length=400)
    period: str = Field(pattern=MONTH)
    rows: list[ChatRow] = Field(max_length=10000)
    budgets: dict[Category,int] = Field(default_factory=dict)
    allow_model: bool = False
    previous: Tool | None = None
    @model_validator(mode="after")
    def check(self):
        if SENSITIVE.search(self.question):raise ValueError("sensitive or unsupported question")
        if "Income" in self.budgets or any(not 0<=v<=100_000_000_000 for v in self.budgets.values()):raise ValueError("invalid budgets")
        return self

class Plan(StrictModel):
    calls: list[Tool] = Field(max_length=4)

def shift_month(month,n):
    y,m=map(int,month.split("-")); k=y*12+m-1+n
    return f"{k//12:04d}-{k%12+1:02d}"
def fmt(p):
    return f"INR {p/100:,.2f}"
def sum_m(rows, metric):
    if metric=="count": return len(rows)
    if metric=="net":return sum(x.amountPaise*(1 if x.direction=="income" else -1) for _,x in rows)
    return sum(x.amountPaise for _,x in rows if x.direction==metric)
def intent_edit(question):
    return bool(re.search(r"\b(change|edit|correct|reclassify|recategorize|categorise|categorize|move|set)\b",question,re.I))
def wants_budget(question):
    return bool(re.search(r"\b(plan|propose|allocate|allocation|create|draft|prepare|suggest|next month|budget for)\b",question,re.I) and re.search(r"\bbudget",question,re.I))
def guard_plan(plan,r):
    # Explicit wording is required for proposed changes.
    if any(t.tool=="edit_category" and not intent_edit(r.question) for t in plan.calls):return False
    if any(t.tool=="budget_proposal" and not wants_budget(r.question) for t in plan.calls):return False
    if sum(t.tool=="edit_category" for t in plan.calls)>1 or sum(t.tool=="budget_proposal" for t in plan.calls)>1:return False
    return True

def local_plan(r):
    q=r.question.lower()
    chart="pie" if "pie" in q or "donut" in q else "line" if "line" in q else "bar" if re.search(r"chart|graph|visuali[sz]",q) else "none"
    if r.previous and chart!="none" and re.search(r"\b(it|that|same|previous|instead)\b",q) and r.previous.tool in ("aggregate","summary","report"):
        return Plan(calls=[r.previous.model_copy(update={"chart":chart,"tool":"aggregate" if r.previous.tool=="summary" else r.previous.tool})])
    months=[]
    for match in re.finditer(r"\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b",q):
        m=list(calendar.month_abbr).index(match[1][:3].title()); y=match[2] or r.period[:4]; months.append(f"{y}-{m:02d}")
    for m in re.findall(r"\b(?:19\d{2}|20\d{2})-(?:0[1-9]|1[0-2])\b",q): months.append(m)
    start=end=r.period
    if months:start,end=min(months),max(months)
    elif "last month" in q or "previous month" in q:start=end=shift_month(r.period,-1)
    elif re.search(r"\b(?:last|past|previous)\s+(\d{1,2}|two|three|four|six|twelve)\s+months\b",q):
        v=re.search(r"\b(?:last|past|previous)\s+(\d{1,2}|two|three|four|six|twelve)\s+months\b",q)[1]
        n=int(v) if v.isdigit() else {"two":2,"three":3,"four":4,"six":6,"twelve":12}[v];start=shift_month(r.period,-min(23,max(0,n-1)))
    elif re.search(r"all (?:months|time|history)|overall|historical|trend|month(?:ly)? comparison|across months",q):start=end=None
    cat=next((c for c in CATEGORIES if re.search(r"\b"+c.lower()+r"\b",q)),None)
    # Recognized local purpose vocabulary; no free-text name matching.
    purposes=sorted({x.purpose.lower() for x in r.rows if x.purpose.lower()!="payment note not available"},key=len,reverse=True)
    purpose=next((p for p in purposes if re.search(r"(?<!\w)"+re.escape(p)+r"(?!\w)",q)),None)
    amount=None
    m=re.search(r"(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:rupees|rs)\b",q)
    if m:
        from decimal import Decimal
        try:amount=int(Decimal((m[1] or m[2]).replace(",",""))*100)
        except Exception:amount=None
    target=months[-1] if months else shift_month(r.period,1)
    exact=None
    d=re.search(r"\b(20\d{2}-\d{2}-\d{2})\b",q)
    if d:
        try: exact=date.fromisoformat(d[1])
        except ValueError:pass
    direction="income" if re.search(r"\bincome|credit|received\b",q) and not re.search(r"expense|spend|net",q) else "expense"
    metric="count" if re.search(r"\bhow many|count|number of transaction",q) else "net" if re.search(r"\bnet|cash flow|balance\b",q) else direction
    if intent_edit(q) and re.search(r"\bcategory|categor|to (?:food|transport|shopping|bills|entertainment|health|education|other)\b",q):
        mc=re.search(r"\bto\s+(food|transport|shopping|bills|entertainment|health|education|other)\b",q)
        if mc and (amount or purpose or exact):
            return Plan(calls=[Tool(tool="edit_category",start_month=start,end_month=end,purpose=purpose,amount_paise=amount,exact_date=exact,new_category=mc[1].title())])
        return Plan(calls=[])
    if re.search(r"remind|\bdue\b|upcoming",q):return Plan(calls=[Tool(tool="reminders")])
    scenario=re.search(r"\b(\d{1,3})\s*(?:%|percent)",q)
    if scenario and re.search(r"reduc|cut|lower|what if|scenario|save",q):
        return Plan(calls=[Tool(tool="scenario",start_month=start,end_month=end,category=cat,purpose=purpose,reduction_percent=min(100,int(scenario[1])),chart=chart if chart!="none" else "bar")])
    if wants_budget(q):return Plan(calls=[Tool(tool="budget_proposal",target_month=target,target_total_paise=amount)])
    if re.search(r"\bforecast|predict|project(?:ion)?|estimate next month\b",q):return Plan(calls=[Tool(tool="forecast",target_month=target,chart=chart if chart!="none" else "bar")])
    if "report" in q or "full audit" in q:return Plan(calls=[Tool(tool="report",start_month=start,end_month=end,chart=chart if chart!="none" else "bar")])
    if re.search(r"anomal|duplicate|outlier|quality|unusual|review flag|missing",q):return Plan(calls=[Tool(tool="quality",start_month=start,end_month=end)])
    if re.search(r"recurr|subscription|repeat",q):return Plan(calls=[Tool(tool="recurring",start_month=None,end_month=None)])
    if "budget" in q or "limit" in q:return Plan(calls=[Tool(tool="budget_review",start_month=r.period,end_month=r.period)])
    if re.search(r"\btop|largest|highest|most expensive|biggest\b",q):
        n=re.search(r"\btop\s+(\d+)",q)
        return Plan(calls=[Tool(tool="top",start_month=start,end_month=end,category=cat,purpose=purpose,direction=direction,limit=min(50,max(1,int(n[1]))) if n else 5,chart=chart)])
    if re.search(r"weekly|daily|by week|compar|trend|chart|graph|visuali[sz]|breakdown|by category|by month|by day|show categories|where.*spend",q):
        group="month" if re.search(r"month|trend|compar|histor",q) else "week" if "week" in q else "day" if "day" in q or "daily" in q else "purpose" if "purpose" in q else "category"
        if group=="month" and start==end and not months and not re.search(r"this month|last month|previous month",q):start=end=None
        return Plan(calls=[Tool(tool="aggregate",start_month=start,end_month=end,category=cat,purpose=purpose,metric=metric,group=group,chart=chart if chart!="none" else "bar")])
    if purpose or cat or re.search(r"spen|expense|income|summary|summari|how much|how many|total|balance|cash flow|transactions|credits|debits",q):
        return Plan(calls=[Tool(tool="summary",start_month=start,end_month=end,exact_date=exact,category=cat,purpose=purpose,metric=metric,chart=chart)])
    return Plan(calls=[])

class ModelChoice(StrictModel):
    tool: Literal["summary","aggregate","top","quality","recurring","budget_review","budget_proposal","forecast","scenario","edit_category","report","reminders"]
    chart: Literal["none","bar","line","pie"]
    group: Literal["category","month","purpose","day","week"]
    metric: Literal["expense","income","net","count"]
    scope: Literal["parsed","selected","previous","all"]
    category: Literal["any","Food","Transport","Shopping","Bills","Entertainment","Health","Education","Other"]
class ModelChoices(StrictModel):
    calls: list[ModelChoice] = Field(max_length=3)

def model_plan(r,fallback):
    if not r.allow_model or not gemini.configured():return None
    raw=gemini.choose(r.question,r.period,r.previous.tool if r.previous else None)
    if raw is None:return None
    try:choices=ModelChoices.model_validate(raw).calls
    except (ValidationError,ValueError,TypeError):return None
    if not choices:return None if fallback.calls else Plan(calls=[])
    base=fallback.calls[0] if fallback.calls else None
    if base is None:
        try:
            context=local_plan(r.model_copy(update={"question":r.question+" summary"}))
            base=context.calls[0] if context.calls else None
        except (ValueError,ValidationError,OverflowError):base=None
    if base is None:base=Tool(tool="summary",start_month=r.period,end_month=r.period)
    q=r.question.lower()
    followup=bool(r.previous and re.search(r"\b(it|that|same|previous|instead)\b",q) and re.search(r"chart|graph|visuali[sz]",q))
    if followup and fallback.calls:
        return fallback if choices[0].tool in ("summary","aggregate","report") else None
    explicit_dates=bool(re.search(r"\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|this month|last month|previous month|past \w+ months|last \w+ months|previous \w+ months|all (?:months|time|history)|20\d{2}-\d{2})\b",q))
    calls=[]
    for c in choices:
        if c.tool in ("edit_category","budget_proposal","scenario"):
            if not fallback.calls or fallback.calls[0].tool!=c.tool:return None
            t=fallback.calls[0]
        elif c.tool=="forecast":
            t=Tool(tool="forecast",target_month=base.target_month or shift_month(r.period,1),chart=c.chart if c.chart!="none" else "bar")
        elif c.tool=="reminders":
            t=Tool(tool="reminders")
        elif c.tool=="budget_review":
            t=Tool(tool="budget_review",start_month=r.period,end_month=r.period)
        else:
            start,end=base.start_month,base.end_month
            if not explicit_dates and c.scope!="parsed":
                start,end={"selected":(r.period,r.period),"previous":(shift_month(r.period,-1),shift_month(r.period,-1)),"all":(None,None)}[c.scope]
            cat=base.category or (None if c.category=="any" else c.category)
            ch=base.chart if re.search(r"\b(?:pie|line|bar|donut)\b",q) and base.chart!="none" else c.chart
            if c.tool=="aggregate" and ch=="none":ch="bar"
            t=Tool(tool=c.tool,start_month=start,end_month=end,exact_date=base.exact_date,category=cat,purpose=base.purpose,metric=c.metric,group=c.group,chart=ch,direction="income" if c.metric=="income" else "expense",limit=base.limit)
        calls.append(t)
    if fallback.calls and fallback.calls[0].tool in ("edit_category","budget_proposal","scenario") and not any(t.tool==fallback.calls[0].tool for t in calls):return None
    p=Plan(calls=calls)
    return p if guard_plan(p,r) else None

def select(r,t):
    result=[]
    for i,x in enumerate(r.rows):
        m=x.date.isoformat()[:7]
        if t.start_month and m<t.start_month or t.end_month and m>t.end_month:continue
        if t.exact_date and x.date!=t.exact_date:continue
        if t.category and x.category!=t.category:continue
        if t.purpose and t.purpose.lower() not in x.purpose.lower():continue
        if t.amount_paise and x.amountPaise!=t.amount_paise:continue
        result.append((i,x))
    return result
def data_chart(t, pairs, metric=None):
    metric=metric or t.metric
    kind=t.chart
    if kind=="none" or not pairs:return None
    pairs=pairs[:50]
    if kind=="pie" and (any(v<0 for _,v in pairs) or sum(v for _,v in pairs)<=0):kind="bar"
    return {"type":kind,"labels":[k for k,v in pairs],"values":[v for k,v in pairs],"unit":"count" if metric=="count" else "paise"}
def stats(rows):
    income=sum_m(rows,"income"); expense=sum_m(rows,"expense")
    return {"incomePaise":income,"expensePaise":expense,"netPaise":income-expense,"count":len(rows)}
def result(title,lines,chart=None,proposal=None,table=None):
    return {"title":title,"lines":lines,"chart":chart,"proposal":proposal,"table":table}
def historical(r,target):
    months=sorted({x.date.isoformat()[:7] for x in r.rows if x.date.isoformat()[:7]<target})[-3:]
    # Each observed prior month receives equal weight; partial months are expressly disclosed.
    vals={m:Counter() for m in months}
    for x in r.rows:
        m=x.date.isoformat()[:7]
        if m in vals and x.direction=="expense":vals[m][x.category]+=x.amountPaise
    return months,vals
def savings_tool(r,t,budget):
    target=t.target_month or shift_month(r.period,1); months,vals=historical(r,target)
    if not months:return result("Not enough history",["Import at least one prior month of expenses. No projection or proposal was generated."])
    weights={c:sum(vals[m][c] for m in months) for c in CATEGORIES}; total=sum(weights.values())
    if not total:return result("No recorded expenses",["There are no prior debits for a historical baseline."])
    avg=(total+len(months)//2)//len(months)
    target_total=t.target_total_paise or avg
    # Integer allocation with deterministic largest remainder; target totals reconcile exactly.
    limits={c:weights[c]*target_total//total for c in CATEGORIES}
    rem=target_total-sum(limits.values())
    ranked=sorted(CATEGORIES,key=lambda c:(-(weights[c]*target_total%total),c))
    for c in ranked[:rem]:limits[c]+=1
    lines=[f"Target month: {target}.",f"Baseline: mean of {', '.join(months)}. Recorded months may be incomplete.",f"Historical monthly average: {fmt(avg)}."]
    if budget:
        lines += [f"Proposed total: {fmt(target_total)}. Allocation follows historical category shares, not a prediction or an automatic change. Review each amount before approval."]
        return result("Draft monthly budget",lines,data_chart(t,list(limits.items()),"expense"),{"kind":"budget","period":target,"limits":limits},[{"label":c,"value":v,"unit":"paise"} for c,v in limits.items()])
    pairs=[(m,sum(vals[m].values())) for m in months]+[(target+" estimate",avg)]
    return result("Historical-average projection",lines+["The estimate assumes similar spending; it is not a guaranteed future amount."],data_chart(t,pairs,"expense"),table=[{"label":m,"value":v,"unit":"paise"} for m,v in pairs])

def execute_tool(r,t):
    a=select(r,t); s=stats(a); period=f"{t.start_month or 'earliest'} to {t.end_month or 'latest'}"
    if t.tool=="summary":
        lines=[f"Scope: {period}"+(f"; purpose contains {t.purpose}" if t.purpose else "")+(f"; category {t.category}" if t.category else "")+".",
            f"Matching recorded rows: {s['count']}.",f"Income: {fmt(s['incomePaise'])}; expenses: {fmt(s['expensePaise'])}; net cash flow: {fmt(s['netPaise'])}."]
        return result("Verified summary",lines,data_chart(t,[("Income",s["incomePaise"]),("Expenses",s["expensePaise"])],"expense"))
    if t.tool=="aggregate":
        g=defaultdict(list)
        for i,x in a:
            k=x.category if t.group=="category" else x.purpose if t.group=="purpose" else x.date.isoformat()[:7] if t.group=="month" else "{}-W{:02d}".format(*x.date.isocalendar()[:2]) if t.group=="week" else x.date.isoformat()
            g[k].append((i,x))
        pairs=[(k,sum_m(v,t.metric)) for k,v in g.items()]
        if t.metric!="net":pairs=[p for p in pairs if p[1]>0]
        pairs=sorted(pairs,key=lambda x:x[0]) if t.group in ("month","day","week") else sorted(pairs,key=lambda x:(-x[1],x[0]))
        # Reconciliation over every group, independent of presentation cutoff.
        if sum(v for _,v in pairs)!=sum_m(a,t.metric):raise ValueError("group total mismatch")
        shown=pairs[:50]
        notes=[f"Scope: {period}. Verified total: "+(str(sum_m(a,t.metric)) if t.metric=="count" else fmt(sum_m(a,t.metric)))+".",f"Showing {len(shown)} of {len(pairs)} groups."]
        if pairs:
            highest=max(pairs,key=lambda pair:pair[1]); notes.append(f"Highest recorded group: {highest[0]} ({highest[1] if t.metric=='count' else fmt(highest[1])}).")
        if t.group=="month" and len(pairs)>1 and t.metric in ("expense","income","count"):
            first,last=pairs[0],pairs[-1]
            if first[1]:notes.append(f"{first[0]} to {last[0]}: {(last[1]-first[1])/first[1]*100:+.1f}% change. Imported months may be incomplete.")
        return result(f"{t.metric.title()} by {t.group}",notes,
            data_chart(t,shown),table=[{"label":k,"value":v,"unit":"count" if t.metric=="count" else "paise"} for k,v in shown])
    if t.tool=="top":
        top=sorted(((i,x) for i,x in a if t.direction=="all" or x.direction==t.direction),key=lambda p:(-p[1].amountPaise,p[1].date,p[0]))[:t.limit]
        pairs=[(x.date.isoformat()+" "+x.purpose,x.amountPaise) for _,x in top]
        return result("Largest recorded transactions",[f"Scope: {period}. Showing {len(top)} matching rows."],data_chart(t,pairs,"expense"),table=[{"label":k,"value":v,"unit":"paise"} for k,v in pairs])
    if t.tool=="quality":
        c=Counter((x.date,x.amountPaise,x.direction,x.category,x.purpose) for _,x in a)
        amounts=[x.amountPaise for _,x in a if x.direction=="expense"]; med=median(amounts) if amounts else 0
        return result("Data-quality review",[f"Similar rows: {sum(n-1 for n in c.values() if n>1)}; large expenses (over 3x median, at least five expenses): {sum(v>3*med for v in amounts) if len(amounts)>=5 and med else 0}; review flags: {sum(x.needsReview for _,x in a)}.","These are review signals, not fraud determinations."])
    if t.tool=="recurring":
        g=defaultdict(set)
        for _,x in a:
            if x.direction=="expense" and not x.needsReview:g[(x.category,x.purpose,x.amountPaise)].add(x.date.isoformat()[:7])
        repeated=[{"label":f"{c}: {p} ({len(ms)} months)","value":v,"unit":"paise"} for (c,p,v),ms in sorted(g.items()) if len(ms)>=2][:50]
        return result("Recurring candidates",["Same cleaned purpose, category and amount observed in multiple months. These are candidates, not confirmed subscriptions."],table=repeated)
    if t.tool=="reminders":
        g=defaultdict(list)
        for _,x in a:
            if x.direction=="expense" and x.purpose!="Payment note not available":g[(x.purpose.lower(),x.amountPaise)].append(x.date)
        items=[]
        for (p,v),ds in g.items():
            if len({d.strftime("%Y-%m") for d in ds})<2:continue
            last=max(ds);y,m=map(int,shift_month(last.isoformat()[:7],1).split("-"))
            items.append({"title":p,"due":date(y,m,min(last.day,calendar.monthrange(y,m)[1])).isoformat(),"amountPaise":v})
        items=sorted(items,key=lambda i:(i["due"],i["title"]))[:20]
        out=result("Payment reminders",[f"{i['due']}: {i['title']}, {fmt(i['amountPaise'])}" for i in items] or ["No payment repeats across two months yet."]+[])
        out["reminders"]=items;out["lines"].append("Estimated from past payments; confirm each due date.")
        return out
    if t.tool=="budget_review":
        b=Counter()
        for _,x in a:
            if x.direction=="expense":b[x.category]+=x.amountPaise
        return result("Budget review",[f"{c}: {fmt(b[c])} recorded / {fmt(v)} limit; {fmt(v-b[c])} remaining." for c,v in r.budgets.items()] or ["No limits configured for the selected month."])
    if t.tool in ("budget_proposal","forecast"):return savings_tool(r,t,t.tool=="budget_proposal")
    if t.tool=="scenario":
        actual=s["expensePaise"];difference=(actual*t.reduction_percent+50)//100
        return result("Hypothetical expense scenario",[f"Recorded matching expenses: {fmt(actual)}; assumed reduction: {t.reduction_percent}%.",f"Hypothetical expense: {fmt(actual-difference)}; difference: {fmt(difference)}.", "Illustrative only; no budget or transaction changed."],data_chart(t,[("Recorded",actual),("Hypothetical",actual-difference)],"expense"))
    if t.tool=="edit_category":
        a=[(i,x) for i,x in a if x.direction=="expense"]
        if len(a)!=1:
            return result("More detail needed",[f"Found {len(a)} matching expense records. No change was proposed. Specify the exact date, purpose and/or amount."],table=[{"label":x.date.isoformat()+" "+x.purpose+" ("+x.category+")","value":x.amountPaise,"unit":"paise"} for _,x in a[:15]])
        i,x=a[0]
        if x.category==t.new_category:return result("No change needed",["The matching record already has this category."])
        return result("Category correction proposal",[f"{x.date.isoformat()} · {x.purpose} · {fmt(x.amountPaise)}: {x.category} → {t.new_category}. No record has changed."],
            proposal={"kind":"category_edit","row_index":i,"from_category":x.category,"to_category":t.new_category,"date":x.date.isoformat(),"amount_paise":x.amountPaise,"purpose":x.purpose})
    if t.tool=="report":
        pairs=sorted(((c,sum(x.amountPaise for _,x in a if x.direction=="expense" and x.category==c)) for c in CATEGORIES),key=lambda x:-x[1])
        pairs=[p for p in pairs if p[1]]
        if sum(v for _,v in pairs)!=s["expensePaise"]:raise ValueError("report reconciliation")
        return result("Exportable expense report",[f"Scope: {period}; records: {s['count']}.",f"Income {fmt(s['incomePaise'])}; expenses {fmt(s['expensePaise'])}; net {fmt(s['netPaise'])}."],data_chart(t,pairs,"expense"),table=[{"label":k,"value":v,"unit":"paise"} for k,v in pairs])
    raise ValueError("unsupported tool")

class ChatState(TypedDict,total=False):
    request: ConversationRequest
    trace: list
    plan: Plan
    planner: str
    results: list
    verified: bool
    replanned: list
def add_trace(s, name,detail):return [*s.get("trace",[]),{"stage":name,"detail":detail}]
def observe(s):return {"trace":add_trace(s,"Observe","Validated minimized ledger and question; no bank identifiers accepted.")}
def analyse(s):return {"trace":add_trace(s,"Analyse","Prepared question and selected reporting period.")}
def plan(s):
    r=s["request"]
    try:fallback=local_plan(r)
    except (ValueError,ValidationError,OverflowError):fallback=Plan(calls=[])
    p=None
    if r.allow_model:
        try:p=model_plan(r,fallback)
        except (ValueError,ValidationError,OverflowError,TypeError):p=None
    mode="gemini" if p is not None else "local"
    if p is None:p=fallback
    if not guard_plan(p,r):p=Plan(calls=[]);mode="local"
    detail=f"{mode} planner selected {len(p.calls)} validated tool(s)."
    if r.allow_model and mode=="local":detail+=" Model unavailable or output rejected; deterministic fallback."
    return {"plan":p,"planner":mode,"trace":add_trace(s,"Plan",detail)}
AGENTS={"summary":"Analysis","aggregate":"Analysis","top":"Analysis","report":"Analysis","scenario":"Analysis",
    "forecast":"Budget","budget_review":"Budget","budget_proposal":"Budget","recurring":"Recurring-payments",
    "quality":"Data-quality","reminders":"Reminder","edit_category":"Categorisation"}
def execute(s):
    try:results=[execute_tool(s["request"],t) for t in s["plan"].calls]
    except Exception:results=None
    done=", ".join(f"{AGENTS[t.tool]} agent ({t.tool})" for t in s["plan"].calls) or "no agent"
    return {"results":results,"trace":add_trace(s,"Execute",f"Orchestrator delegated to: {done}. Changes are proposals only.")}
def verify(s):
    try:
        expected=[execute_tool(s["request"],t) for t in s["plan"].calls]
        ok=s["results"]==expected
    except Exception:ok=False
    return {"verified":ok,"results":s["results"] if ok else [],"trace":add_trace(s,"Verify","Recomputed tool outputs and reconciled totals." if ok else "Results withheld after verification failure.")}
def update(s):return {"trace":add_trace(s,"Update","Returned verified results and proposed changes; no automatic mutations.")}
def empty_tools(s):
    r=s["request"]
    return [n for n,t in enumerate(s["plan"].calls) if t.tool in ("summary","aggregate","top","report") and t.start_month and r.rows and not select(r,t)]
def replan(s):
    calls=list(s["plan"].calls);idx=empty_tools(s)
    for n in idx:calls[n]=calls[n].model_copy(update={"start_month":None,"end_month":None,"exact_date":None})
    s2={**s,"plan":Plan(calls=calls),"trace":add_trace(s,"Re-plan","No records in the requested period; widened to all months.")}
    return {"plan":s2["plan"],"replanned":idx,**execute(s2)}
NODES=[observe,analyse,plan,execute,verify,update]
if LANGGRAPH:
    builder=StateGraph(ChatState)
    for node in NODES:builder.add_node("chat_"+node.__name__,node)
    builder.add_edge(START,"chat_observe")
    builder.add_node("chat_replan",replan)
    for a,b in zip(NODES,NODES[1:]):
        if a is not execute:builder.add_edge("chat_"+a.__name__,"chat_"+b.__name__)
    builder.add_conditional_edges("chat_execute",lambda s:"chat_replan" if empty_tools(s) else "chat_verify",["chat_replan","chat_verify"])
    builder.add_edge("chat_replan","chat_verify")
    builder.add_edge("chat_update",END)
    graph=builder.compile()
else:graph=None
def run_conversation(r):
    state={"request":r,"trace":[]}
    if graph is not None:state=graph.invoke(state)
    else:
        for node in NODES:
            state.update(node(state))
            if node is execute and empty_tools(state):state.update(replan(state))
    for n in state.get("replanned",[]):
        if n<len(state["results"]):state["results"][n]["lines"].insert(0,"Nothing found for the requested period, so this shows all months.")
    return {"runtime":"langgraph" if LANGGRAPH else "sequential-fallback","planner":state["planner"],"verified":state["verified"],"results":state["results"],"trace":state["trace"],"plan":state["plan"].model_dump(mode="json")}

