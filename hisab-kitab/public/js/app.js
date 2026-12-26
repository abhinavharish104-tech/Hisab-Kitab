
"use strict";
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", {maximumFractionDigits: 2});
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2);

const colors = {Food:"#00c5e2",Transport:"#9a70ff",Shopping:"#f291c4",Bills:"#f5b760",Entertainment:"#5689ff",Health:"#32cf9c",Education:"#e77c76",Other:"#7086a8",Income:"#35d6a0"};
const cats = Object.keys(colors).filter(c => c !== "Income");

const paths = {
  overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  transactions:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  budget:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-6 5h3"/>',
  assistant:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
  agents:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  approvals:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  subscription:'<path d="M20 7H7a4 4 0 0 0 0 8h13m-4-12 4 4-4 4M8 11l-4 4 4 4"/>',
  alert:'<path d="M12 3 2 20h20zM12 9v4m0 4h.01"/>',
  goals:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  simulator:'<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
  reports:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l-2-2"/>',
  moon:'<path d="M20.5 14.4A9 9 0 0 1 9.6 3.5 9 9 0 1 0 20.5 14.4z"/>',
  bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8m-8 11a2 2 0 0 0 4 0"/>',
  shield:'<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  income:'<path d="M12 3v15m-6-6 6 6 6-6M4 21h16"/>',
  expense:'<path d="M12 21V6m-6 6 6-6 6 6M4 3h16"/>',
  wallet:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 10h6v5h-6a2.5 2.5 0 0 1 0-5z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  edit:'<path d="m14 5 5 5M4 20l1-5L17 3l4 4L9 19z"/>',
  chart:'<path d="M3 20h18M6 17V9m6 8V4m6 13v-5"/>',
  split:'<path d="M12 21V10m0 0L6 4m6 6 6-6M6 4v5m0-5h5m7 0v5m0-5h-5"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  reset:'<path d="M3 12a9 9 0 1 1 3 6.7M3 12V5m0 7h7"/>',
  sms:'<path d="M4 5h16v11H7l-3 3z"/><path d="M8 9h8M8 12h5"/>',
  brain:'<path d="M9.5 4a3.5 3.5 0 0 0-3.5 3.5c0 .7.2 1.3.5 1.8A3.5 3.5 0 0 0 5 12.2c0 1.4.8 2.6 2 3.1V17a3 3 0 0 0 3 3h1V4zM14.5 4a3.5 3.5 0 0 1 3.5 3.5c0 .7-.2 1.3-.5 1.8a3.5 3.5 0 0 1 1.5 2.9c0 1.4-.8 2.6-2 3.1V17a3 3 0 0 1-3 3h-1V4z"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'
};
const icon = (n, s = 19) => '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[n] || paths.info) + '</svg>';

const groups = [
  ["Workspace", [
    ["overview", "Overview"],
    ["transactions", "UPI Ledger"],
    ["statements", "Monthly Statements"],
    ["budget", "Smart Budgets"],
    ["assistant", "AI Copilot"],
    ["agents", "Agent Control"],
    ["approvals", "HITL & Audit"]
  ]],
  ["Intelligence", [
    ["subscription", "Subscriptions"],
    ["alert", "Anomalies & QA"],
    ["goals", "Goals"],
    ["simulator", "What-if Lab"],
    ["split", "Expense Split"],
    ["reports", "Reports"]
  ]]
];
const labels = Object.fromEntries(groups.flatMap(x => x[1]));
labels.settings = "Settings & security";

function toast(m, kind = "") {
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.innerHTML = icon(kind === "error" ? "alert" : kind === "warn" ? "shield" : "check") + "<span>" + esc(m) + "</span>";
  $("#toastRoot").append(el);
  setTimeout(() => el.remove(), 4200);
}
function btn(l, a, i = "", c = "", data = "") { return '<button class="btn ' + c + '" data-action="' + a + '" ' + data + '>' + (i ? icon(i, 16) : "") + esc(l) + '</button>'; }
function badge(l, c = "") { return '<span class="badge ' + c + '"><span class="dot"></span>' + esc(l) + '</span>'; }
function heading(t, d, a = "", e = "") { return '<div class="page-heading"><div>' + (e ? '<div class="eyebrow">' + esc(e) + '</div>' : '') + '<h1>' + esc(t) + '</h1><p>' + esc(d) + '</p></div><div class="actions">' + a + '</div></div>'; }
function section(t, d = "", a = "") { return '<div class="section-row"><div><h2>' + esc(t) + '</h2>' + (d ? '<p>' + esc(d) + '</p>' : '') + '</div><div class="actions">' + a + '</div></div>'; }
function kpi(l, v, s, i, c) { return '<article class="card glow kpi" style="--accent:' + c + '"><div class="kpi-head">' + esc(l) + '<div class="kpi-icon">' + icon(i, 17) + '</div></div><div class="kpi-value">' + esc(v) + '</div><div class="kpi-sub">' + esc(s) + '</div></article>'; }
function catBadge(c) { return '<span class="badge"><i class="category-dot" style="background:' + (colors[c] || colors.Other) + '"></i>' + esc(c) + '</span>'; }
function insight(t, d, i, c, actHtml = "") { return '<div class="insight"><div class="insight-icon" style="--accent:' + c + '">' + icon(i, 17) + '</div><div style="flex:1"><strong>' + esc(t) + '</strong><p>' + esc(d) + '</p></div>' + actHtml + '</div>'; }

const P=HKPrivacy, S=HKStatements, C=HKCopilot, KEY="hisab-kitab-v3-private";
const today=()=>S.localDate();
const fresh=()=>({transactions:[],statements:[],statementSeq:0,budgets:{},monthBudgets:{},goals:[],approvals:[],runs:[],theme:"dark",reduce:false,large:false,contrast:false});
let state=fresh();
try {
 const saved=JSON.parse(localStorage.getItem(KEY)||"null");
 // Deliberately never migrate the old raw-identifier/credential data.
 if(saved&&Array.isArray(saved.transactions)){
  state={...fresh(),...saved};
  state.transactions=state.transactions.filter(t=>P.dateISO(t.date)&&Number.isSafeInteger(t.amountPaise)&&t.amountPaise>0&&P.categories.includes(t.category)).map(t=>{
    const n=P.cleanNote(t.note,{explicit:true});
    return {id:typeof t.id==="string"&&/^[a-zA-Z0-9-]{6,100}$/.test(t.id)?t.id:uid(),sourceId:t.sourceId,date:t.date,amountPaise:t.amountPaise,direction:t.direction==="income"?"income":"expense",category:t.direction==="income"?"Income":t.category==="Income"?"Other":t.category,note:n.note,needsReview:!!t.needsReview};
  });
 }
}catch{}
S.restore(state);
if(!state.monthBudgets||typeof state.monthBudgets!=="object")state.monthBudgets={};
let sessionTag;
try{
 sessionTag=globalThis.sessionStorage?.getItem("hk-demo-session");
 if(!sessionTag){sessionTag=globalThis.crypto?.randomUUID?.()||("demo-"+Date.now()+"-"+Math.random().toString(36).slice(2));globalThis.sessionStorage?.setItem("hk-demo-session",sessionTag)}
}catch{sessionTag="demo-"+Date.now()+"-"+Math.random().toString(36).slice(2)}
const requestHeaders=()=>({"Content-Type":"application/json","X-HK-Session":sessionTag});
let period=today().slice(0,7),page="overview",filter="all",search="",busy=false,fault=false,engine=null,staged=null,replaceSource=null,statementScope="transactions",ledgerSource="all",ledgerAllMonths=false,revision=0,previousTool=null;
let chat=[{role:"assistant",text:"Ask about spending, chart comparisons, budget proposals, category corrections, trends or reports. Import a statement first. No payment or banking credentials are needed."}];
let splitResult=null,simResult=null;
const rs=n=>money(n/100);
const monthLabel=p=>new Date(p+"-01T12:00:00").toLocaleDateString("en-IN",{month:"long",year:"numeric"});
const months=()=>[...new Set([today().slice(0,7),...state.transactions.map(t=>t.date.slice(0,7)),...state.statements.map(S.uploadMonth),...Object.keys(state.monthBudgets)])].sort().reverse();
const currentBudget=(p=period)=>state.monthBudgets[p]||state.budgets||{};
const txs=()=>state.transactions.filter(t=>t.date.startsWith(period)).sort((a,b)=>b.date.localeCompare(a.date));
const sum=(a)=>a.reduce((s,t)=>s+t.amountPaise,0);
const totals=(a=txs())=>{const income=sum(a.filter(t=>t.direction==="income")),expense=sum(a.filter(t=>t.direction==="expense"));return {income,expense,net:income-expense,count:a.length}};
const byCategory=(a=txs())=>Object.fromEntries(cats.map(c=>[c,sum(a.filter(t=>t.direction==="expense"&&t.category===c))]));
const pending=()=>state.approvals.filter(x=>x.status==="pending");
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch{toast("Local storage unavailable. Data remains in this session.","warn")}}
function empty(t){return '<div class="empty">'+icon("info",20)+esc(t)+'</div>'}
const card=(t,body,d="",a="")=>'<article class="card">'+section(t,d,a)+body+'</article>';
const grid=(...a)=>'<div class="split-grid">'+a.join("")+'</div>';
const row=(a,b)=>'<div class="progress-meta"><strong>'+esc(a)+'</strong><strong>'+esc(b)+'</strong></div>';
const progress=(n,c="var(--cyan)")=>'<div class="progress-track"><div class="progress-fill" style="width:'+Math.max(0,Math.min(100,n))+'%;background:'+c+'"></div></div>';
function categoryChart(){const b=byCategory(),total=totals().expense;return total?Object.entries(b).filter(x=>x[1]).sort((x,y)=>y[1]-x[1]).map(([c,n])=>'<div class="category-row">'+row(c,rs(n))+progress(100*n/total,colors[c])+'</div>').join(""):empty("No expenses for this month.");}
function trendChart(){
 if(!state.transactions.length)return empty("Import a statement to see monthly cash flow.");
 const m=months().slice(0,6).reverse(),v=m.map(p=>totals(state.transactions.filter(t=>t.date.startsWith(p))));
 const max=Math.max(1,...v.flatMap(t=>[t.income,t.expense]));
 return m.map((p,i)=>'<div class="category-row">'+row(monthLabel(p),rs(v[i].net)+" net")+'<small>Income '+rs(v[i].income)+'</small>'+progress(v[i].income/max*100,"var(--green)")+'<small>Expenses '+rs(v[i].expense)+'</small>'+progress(v[i].expense/max*100,"var(--cyan)")+'</div>').join("");
}
function table(a,edit=false){
 return a.length?'<div class="table-wrap"><table><thead><tr><th>Payment purpose</th><th>Date</th><th>Category</th><th>Status</th><th>Amount</th>'+(edit?'<th>Actions</th>':'')+'</tr></thead><tbody>'+a.map(t=>'<tr><td><div class="merchant-cell"><div class="merchant-icon">'+icon(t.direction==="income"?"income":"expense",15)+'</div><strong>'+esc(t.note)+'</strong></div></td><td>'+esc(t.date)+'</td><td>'+catBadge(t.category)+'</td><td>'+badge(t.needsReview?"Review":"Categorized",t.needsReview?"amber":"green")+'</td><td class="amount '+(t.direction==="income"?"green":"")+'">'+(t.direction==="income"?"+":"−")+rs(t.amountPaise)+'</td>'+(edit?'<td><div class="table-actions">'+btn("Edit","edit","edit","small",'data-id="'+esc(t.id)+'"')+btn("Delete","delete","trash","small",'data-id="'+esc(t.id)+'"')+'</div></td>':'')+'</tr>').join("")+'</tbody></table></div>':empty("No records. Import a statement to begin.");
}
function overview(){
 const t=totals(), review=txs().filter(t=>t.needsReview).length;
 return heading("Financial overview","Your private spend workspace · "+monthLabel(period),btn("Import statement","import","upload","primary")+btn("Manage statements","statements","reports")+btn("Add expense","add","plus"))+
 '<div class="kpi-grid">'+kpi("Income",rs(t.income),"Recorded credits","income","var(--green)")+kpi("Expenses",rs(t.expense),"Recorded debits","expense","var(--cyan)")+kpi("Net cash flow",rs(t.net),"Not a bank balance","wallet","var(--violet)")+kpi("Transactions",String(t.count),review+" need review · "+S.list(state,period).length+" statements","transactions","var(--amber)")+'</div>'+
 grid(card("Spending breakdown",categoryChart(),"Purpose-based categorization"),card("Cash flow",trendChart(),"Up to six recorded months"))+
 '<div class="split-grid" style="margin-top:16px">'+card("Recent transactions",table(txs().slice(0,6)),"Only cleaned payment notes",btn("View ledger","ledger","transactions","small"))+card("Privacy & copilot",insight("Private by default","No seed data or raw banking identifiers. Imported text is processed here in your browser.","shield","var(--green)")+insight("Verified analytics","The copilot uses allowlisted arithmetic tools; no payments or account connections.","assistant","var(--violet)",btn("Run audit","audit","","small"))+insight("Needs review",review+" records need manual categorization.","alert","var(--amber)"))+'</div>';
}
function ledgerRows(){
 return (ledgerAllMonths?state.transactions.slice().sort((a,b)=>b.date.localeCompare(a.date)):txs()).filter(t=>ledgerSource==="all"||ledgerSource==="manual"&&!t.sourceId||t.sourceId===ledgerSource);
}
function transactions(){
 let a=ledgerRows().filter(t=>(filter==="all"||filter===t.direction||filter==="review"&&t.needsReview)&&(!search||[t.note,t.category,t.date].join(" ").toLowerCase().includes(search.toLowerCase())));
 const opts=[["all","All statements and manual records"],["manual","Manual / older unlinked records"],...state.statements.map(s=>[s.id,s.label])];
 const sel=(id,label,values,value)=>'<select id="'+id+'" aria-label="'+label+'">'+values.map(([v,n])=>'<option value="'+esc(v)+'" '+(v===value?"selected":"")+'>'+esc(n)+'</option>').join("")+'</select>';
 return heading("UPI ledger","Review and correct sanitized transaction records.",btn("Import","import","upload","primary")+btn("Add record","add","plus")+btn("Export selected ledger","export-ledger","download"))+
 card("Transactions",'<div class="filterbar"><input id="search" aria-label="Search payment notes" placeholder="Search purpose or category" value="'+esc(search)+'">'+sel("filter","Filter direction",[["all","All directions"],["expense","Expense"],["income","Income"],["review","Needs review"]],filter)+sel("ledgerSource","Statement filter",opts,ledgerSource)+sel("ledgerMonths","Period scope",[["month",monthLabel(period)],["all","All months"]],ledgerAllMonths?"all":"month")+btn("Filter","filter")+'</div>'+table(a,true),a.length+" matching records");
}
function monthlyStatements(){
 const list=S.list(state,period,statementScope),inMonth=S.list(state,period),uploads=S.list(state,period,"uploaded"),t=totals();
 const entries=list.map(s=>{
  const id='data-id="'+esc(s.id)+'"';
  const periodText=s.months.length?s.months.map(monthLabel).join(" · "):"No remaining transactions";
  return '<article class="card statement-card"><div class="section-row"><div><h2>'+esc(s.label)+'</h2><p>Imported '+esc(S.localDate(s.importedAt))+' · '+s.total+' total records</p></div>'+badge(s.monthCount+' in '+monthLabel(period),s.monthCount?"green":"")+'</div><p class="muted">'+esc(periodText)+'</p><div class="statement-metrics">'+row("Selected-month income",rs(s.income))+row("Selected-month expenses",rs(s.expense))+row("Rejected source rows",String(s.rejected))+'</div><div class="actions">'+btn("Edit / view records","statement-ledger","edit","small",id)+btn("Rename","rename-statement","edit","small",id)+btn("Replace CSV","replace-statement","upload","small",id)+btn("Export CSV","statement-export","download","small",id)+(s.monthCount?btn("Delete selected month","delete-statement-month","trash","danger small",id):"")+btn("Delete entire statement","delete-statement","trash","danger small",id)+'</div></article>';
 }).join("");
 return heading("Monthly statements","Manage imported CSV batches independently. Reporting months follow each transaction date.",btn("Import statement","import","upload","primary"))+
 '<div class="kpi-grid">'+kpi("Statements in month",String(inMonth.length),"By transaction date","reports","var(--cyan)")+kpi("Uploaded this month",String(uploads.length),"By import date","upload","var(--violet)")+kpi("Month income",rs(t.income),"All recorded credits","income","var(--green)")+kpi("Month expenses",rs(t.expense),"All recorded debits","expense","var(--amber)")+'</div>'+
 card("Statement library",'<div class="filterbar">'+[["transactions","Contains selected month's records"],["uploaded","Uploaded in selected month"],["all","All statements"]].map(([v,n])=>btn(n,"statement-scope","",statementScope===v?"primary":"",'data-scope="'+v+'"')).join("")+'</div><p class="muted">Only sanitized records and a private display label are stored. A multi-month statement appears in every month it covers.</p>')+
 '<div class="statement-grid">'+(entries||card("No statements here",empty("Import a CSV or switch the statement filter.")))+'</div>';
}
function budget(){
 const b=byCategory();
 return heading("Smart budgets","Set your own monthly limits; proposed changes require approval.",btn("Set limits","budgets","edit","primary")+btn("Review budgets","budget-run","assistant"))+
 '<div class="three-grid">'+cats.map(c=>{let limit=currentBudget()[c]||0;return card(c,row("Spent",rs(b[c]))+row("Limit",limit?rs(limit):"Not set")+progress(limit?100*b[c]/limit:0,colors[c])+row("Remaining",limit?rs(limit-b[c]):"—"))}).join("")+'</div>';
}
function anomalyFacts(){
 const a=txs(),g=new Map(),es=a.filter(t=>t.direction==="expense").map(t=>t.amountPaise).sort((a,b)=>a-b),mid=Math.floor(es.length/2),med=es.length%2?es[mid]:(es[mid-1]+es[mid])/2;
 for(const t of a){const k=[t.date,t.amountPaise,t.direction,t.category].join("|");g.set(k,(g.get(k)||0)+1)}
 return {similarRecords:[...g.values()].reduce((s,n)=>s+Math.max(0,n-1),0),largeExpenses:es.length>=5?es.filter(x=>x>3*med).length:0,reviewCount:a.filter(t=>t.needsReview).length};
}
function recurringFacts(){
 const g=new Map();for(const t of state.transactions.filter(t=>t.direction==="expense"&&!t.needsReview)){let key=t.category+"|"+t.amountPaise;let v=g.get(key)||{category:t.category,amountPaise:t.amountPaise,months:new Set()};v.months.add(t.date.slice(0,7));g.set(key,v)}
 return [...g.values()].filter(x=>x.months.size>=2).map(x=>({...x,months:x.months.size})).sort((a,b)=>b.months-a.months);
}
function subscription(){const a=recurringFacts();return heading("Recurring payment candidates","Matching category and amount across months—not confirmed subscriptions.",btn("Analyse recurrence","recurring-run","assistant","primary"))+card("Recurring patterns",a.length?a.map(x=>insight(x.category+" · "+rs(x.amountPaise),x.months+" distinct months; verify the purpose yourself.","subscription","var(--cyan)")).join(""):empty("Import records from at least two months to identify candidates."));}
function anomalyPage(){const a=anomalyFacts();return heading("Anomalies & quality","Potential duplicates and unusual amounts are review signals, not fraud findings.",btn("Audit","audit","assistant","primary"))+'<div class="kpi-grid">'+kpi("Similar records",String(a.similarRecords),"Never auto-deleted","alert","var(--amber)")+kpi("Large expenses",String(a.largeExpenses),"Above 3× median (minimum 5 expenses)","chart","var(--violet)")+kpi("Needs review",String(a.reviewCount),"Unrecognized notes","shield","var(--cyan)")+'</div>'+card("Review queue",table(txs().filter(t=>t.needsReview),true));}
function goals(){return heading("Savings goals","Track a target manually; no money is moved.",btn("Add goal","goal","plus","primary"))+'<div class="split-grid">'+(state.goals.length?state.goals.map(g=>card(g.name,row("Saved",rs(g.saved))+row("Target",rs(g.target))+progress(100*g.saved/g.target)+row("Remaining",rs(Math.max(0,g.target-g.saved)))+btn("Update goal","goal-edit","edit","small",'data-id="'+g.id+'"')+btn("Remove","goal-delete","trash","small",'data-id="'+g.id+'"'))).join(""):card("No goals",empty("Create a goal and enter your current savings manually.")))+'</div>';}
function simulator(){return heading("What-if laboratory","Illustrative calculation only; does not change your actual spending.")+grid(card("Scenario",'<form id="simForm" class="stack"><label>Expense reduction (%)<input name="percent" type="number" min="0" max="100" value="10" required></label><label>Number of months<input name="months" type="number" min="1" max="60" value="3" required></label><button class="btn primary" type="submit">Calculate</button></form>'),card("Projected difference",simResult?row("Monthly decrease",rs(simResult.monthly))+row("Over selected months",rs(simResult.total))+ '<p class="muted">Assumes the selected month repeats unchanged.</p>':empty("Enter a hypothetical scenario.")));}
function split(){return heading("Expense split","Calculate an equal split; no requests or payments are sent.")+grid(card("Split calculator",'<form id="splitForm" class="stack"><label>Amount (₹)<input name="amount" type="number" step="0.01" min="0.01" required></label><label>Participants<input name="people" type="number" min="2" max="50" step="1" value="2" required></label><button class="btn primary" type="submit">Calculate</button></form>'),card("Shares",splitResult?splitResult.map((x,i)=>row("Participant "+(i+1),rs(x))).join(""):empty("Enter an amount and number of participants.")));}
function reports(){const t=totals();return heading("Reports","Download a sanitized ledger, not the original bank statement.",btn("Export month CSV","export","download","primary")+btn("Export summary JSON","report","download"))+grid(card("Monthly summary",row("Income",rs(t.income))+row("Expenses",rs(t.expense))+row("Net cash flow",rs(t.net))+row("Transactions",String(t.count))),card("Category totals",categoryChart()));}
const stages=["Observe","Analyse","Plan","Execute","Verify","Update"];
const agentNames=[["Ingestion","upload","Local parser and PII minimization"],["Categorizer","brain","Recognized purpose rules"],["Analyst","chart","Integer-paise calculations"],["Anomaly","alert","Review flags"],["Budget","budget","User-defined limits"],["Recurrence","subscription","Repeat candidates"],["Safety","shield","Read-only boundary"],["Verifier","check","Reconciliation and fallback"]];
function agentPage(){
 const r=state.runs[0];
 return heading("Agent control center","Observe → Analyse → Plan → Execute → Verify → Update",btn(fault?"Fault simulation ON":"Simulate tool failure","fault","bolt",fault?"danger":"")+btn("Run full audit","audit","assistant","primary"))+
 '<div class="loop-bar">'+stages.map(s=>'<div class="loop-step '+(r?.trace?.some(t=>t.stage===s)?"done":"")+'"><strong>'+s+'</strong></div>').join("")+'</div>'+
 grid(card("Tool topology",'<div class="agent-map"><div class="orchestrator">Bounded orchestrator<small>'+esc(engine?.runtime||"browser fallback")+'</small></div><div class="agent-grid">'+agentNames.map(([n,i,d])=>'<div class="agent-node">'+icon(i)+'<strong>'+n+'</strong><small>'+d+'</small></div>').join("")+'</div></div>'),card("Latest workflow trace",r?'<div class="log-list">'+r.trace.map(l=>'<div class="log-item"><strong>'+esc(l.stage)+'</strong><p>'+esc(l.detail)+'</p></div>').join("")+'</div>'+badge(r.verified?"Verified":"Unverified",r.verified?"green":"amber")+(r.recovered?badge("Recovered","amber"):""):empty("Run an audit to populate the execution trace."),r?esc(r.runtime+" · "+r.planner):"No workflow run yet"));
}
function approvalsPage(){
 return heading("HITL & audit","Only explicit user approval changes local settings.")+grid(card("Pending changes",pending().length?pending().map(a=>'<div class="approval-card"><strong>'+esc(a.title)+'</strong><p>'+esc(a.summary)+'</p><div class="actions">'+btn("Approve","approve","check","primary",'data-id="'+a.id+'"')+btn("Reject","reject","close","danger",'data-id="'+a.id+'"')+'</div></div>').join(""):empty("No pending approvals.")),card("Recent workflow history",state.runs.length?state.runs.map(r=>insight(r.runtime+" · "+r.planner,r.time+" · "+(r.verified?"Verified":"Unverified"),"check","var(--green)")).join(""):empty("No runs yet.")))+card("Decision history",state.approvals.filter(a=>a.status!=="pending").map(a=>row(a.title,a.status)).join("")||empty("No decisions."),"Local activity history; not an immutable audit log.");
}
function assistant(){
 const chips=["Compare spending across all months as a bar chart","Show a category pie chart","Top 5 expenses","Create a budget for next month","Forecast next month","What if I reduce Food spending by 10%?","Generate an expense report","Check anomalies","Find recurring patterns","Make it a line chart"];
 return heading("AI copilot","Ask data-related questions, explore verified interactive charts and prepare local changes.")+
 '<div class="chat-layout advanced-chat"><article class="card chat"><div id="chatMessages" class="chat-messages" aria-live="polite">'+chat.map((m,i)=>'<div class="message '+m.role+'"><div class="chat-text" style="white-space:pre-wrap">'+esc(m.text)+'</div>'+(m.results?C.renderResults(m.results,i):"")+'</div>').join("")+(busy?'<div class="message assistant">Planning and verifying analysis…</div>':'')+'</div><form class="chat-form" id="chatForm"><input name="query" maxlength="400" placeholder="Ask about your imported records…" aria-label="Ask the copilot" autocomplete="off" required><button class="btn primary" type="submit" '+(busy?"disabled":"")+'>Send '+icon("assistant",16)+'</button></form></article><article class="card">'+section("Ask the copilot")+'<div class="stack">'+chips.map(q=>btn(q,"ask","assistant","small",'data-query="'+esc(q)+'"')).join("")+'</div><div class="card privacy-toggle"><strong>'+(engine?.llmConfigured?"Gemini planner configured":"Deterministic fallback")+'</strong><p class="muted">'+(engine?.llmConfigured?"Gemini receives your question (not your ledger) and picks the tools; Python computes and verifies results.":"No Gemini key is set. Rule-based analytics are available.")+' Use synthetic or anonymized records only.</p></div><p class="muted">The backend calculates all amounts. Proposed changes require explicit approval; no money moves or payments are supported.</p></article></div>';
}
function settings(){return heading("Settings & security","Demo privacy and accessibility.")+grid(card("Analytics connection",badge(engine?"Backend available":"Browser fallback",engine?"green":"amber")+'<p class="muted">Gemini plans tool calls using a server-side key. Without a key, rule-based analytics still work.</p>'+row("Runtime",engine?.runtime||"Browser-only")+row("LLM",engine?.llmConfigured?"Connected":engine?.modelConfigured?"Not ready":"Disabled")+'<p class="muted">The server processes minimized analytics requests without intentionally storing them. Only synthetic or anonymized records should be used in the public demo.</p>'+btn("Check connection","check-engine","reset")),card("Accessibility",['theme','reduce','large','contrast'].map(k=>row({theme:"Light theme",reduce:"Reduce motion",large:"Larger text",contrast:"High contrast"}[k],k==="theme"?(state.theme==="light"?"On":"Off"):state[k]?"On":"Off")+btn("Toggle","toggle","", "small",'data-key="'+k+'"')).join("")))+card("Local data",'<p class="muted">Records remain in this browser profile. Local storage is not encrypted. Use anonymized or synthetic demo statements; do not include your personal banking records in a public repository.</p>'+btn("Manage imported statements","statements","reports")+btn("Erase this workspace","reset-all","trash","danger"));}
const views={overview,transactions,statements:monthlyStatements,budget,assistant,agents:agentPage,approvals:approvalsPage,subscription,alert:anomalyPage,goals,simulator,split,reports,settings};
function render(){
 document.documentElement.dataset.theme=state.theme;
 document.body.classList.toggle("reduce-motion",state.reduce);document.body.classList.toggle("large-text",state.large);document.body.classList.toggle("high-contrast",state.contrast);
 $("#themeBtn").innerHTML=icon(state.theme==="dark"?"sun":"moon",17);$("#crumb").textContent="Workspace / "+labels[page];$("#periodText").textContent=monthLabel(period);
 $("#engineModeLabel").textContent=engine?engine.runtime+" | "+(engine.llmConfigured?"Gemini":"local fallback"):"Browser fallback";
 const count=pending().length+anomalyFacts().reviewCount;$("#notifBadge").textContent=count;$("#notifBadge").style.display=count?"grid":"none";
 $("#nav").innerHTML=groups.map(([g,ns])=>'<div class="nav-section">'+g+'</div>'+ns.map(([id,n])=>'<button class="nav-item '+(id===page?"active":"")+'" data-page="'+id+'" '+(id===page?'aria-current="page"':'')+'>'+icon(id,17)+'<span>'+n+'</span></button>').join("")).join("");
 $("#view").innerHTML=views[page]();if(page==="assistant")$("#chatMessages").scrollTop=$("#chatMessages").scrollHeight;
}
function closeNav(){$("#sidebar").classList.remove("open");$("#overlay").classList.remove("show")}
function go(p){if(!views[p])return;page=p;closeNav();render();window.scrollTo(0,0);$("#view").focus({preventScroll:true})}
function modal(title,body){$("#modalRoot").innerHTML='<div class="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="section-row"><h2>'+esc(title)+'</h2>'+btn("Close","close","close","small")+'</div>'+body+'</section></div>';$("#modalRoot button")?.focus()}
function close(){staged=null;replaceSource=null;$("#modalRoot").innerHTML=""}
function download(name,content,mime="text/csv"){const url=URL.createObjectURL(new Blob([content],{type:mime})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function importModal(sourceId=null){
 const old=sourceId?state.statements.find(s=>s.id===sourceId):null;if(sourceId&&!old)return;
 staged=null;replaceSource=sourceId;
 modal(old?"Replace "+old.label:"Import statement",'<div class="stack">'+(old?'<p class="notice">Replacing this statement replaces all '+S.records(state,sourceId).length+' linked records across every month. Other statements and manual records are unaffected. Preview and confirm before changing anything.</p>':'<p class="notice">CSV, TSV or pasted statement table. Only recognized payment-purpose words are retained. Unknown notes need review. Records are organized by transaction month.</p>')+
 '<label>Private statement label<input id="statementLabel" maxlength="60" value="'+esc(old?.label||S.labelDefault(state))+'" placeholder="December statement"></label><label>Choose statement<input id="importFile" type="file" accept=".csv,.tsv,.txt"></label><label>Or paste a table<textarea id="importText" rows="6" placeholder="Date,Narration,Debit,Credit"></textarea></label><div class="actions">'+btn("Preview sanitized records","preview","shield","primary")+btn("Blank CSV template","template","download")+'</div><div id="preview"></div><p class="muted">Original file bytes and filenames are not retained. Export PDFs as CSV first.</p></div>');
}
function previewImport(text){
 try{
  staged=P.parseImport(text);
  $("#importText").value="";$("#importFile").value="";
  const monthCounts={};for(const t of staged.records)monthCounts[t.date.slice(0,7)]=(monthCounts[t.date.slice(0,7)]||0)+1;
  const breakdown=Object.entries(monthCounts).sort().map(([p,n])=>monthLabel(p)+": "+n).join(" · ");
  $("#preview").innerHTML='<div class="notice">'+staged.records.length+' valid rows; '+staged.rejected+' rejected; '+staged.records.filter(x=>x.needsReview).length+' require review. Similar rows are retained.</div><p class="muted">'+esc(breakdown)+'</p>'+table(staged.records.slice(0,8))+(staged.records.length?btn(replaceSource?"Confirm replacement":"Confirm import","commit-import","check","primary"):"");
 }catch(e){staged=null;$("#preview").textContent=e.message;$("#importText").value="";$("#importFile").value=""}
}
function ledgerChanged(){
 revision++;simResult=null;previousTool=null;chat=[{role:"assistant",text:"The ledger has changed. Run a new analysis for the updated figures."}];
}
function transactionModal(t){
 modal(t?"Edit record":"Add record",'<form id="txnForm" class="stack" data-id="'+(t?.id||"")+'"><label>Date<input name="date" type="date" value="'+(t?.date||today())+'" required></label><label>Amount (₹)<input name="amount" type="number" min="0.01" max="1000000000" step="0.01" value="'+(t?t.amountPaise/100:"")+'" required></label><label>Direction<select name="direction"><option value="expense">Expense</option><option value="income" '+(t?.direction==="income"?"selected":"")+'>Income</option></select></label><label>Payment purpose (no names or IDs)<input name="note" maxlength="100" value="'+esc(t?.note||"")+'" placeholder="pani puri"></label><label>Category<select name="category">'+["Auto",...cats].map(c=>'<option '+(t?.category===c?"selected":"")+'>'+c+'</option>').join("")+'</select></label><button class="btn primary" type="submit">Save locally</button></form>');
}
function budgetModal(){modal("Propose monthly limits",'<form id="budgetForm" class="stack">'+cats.map(c=>'<label>'+c+' (₹)<input name="'+c+'" type="number" min="0" max="1000000000" step="0.01" value="'+((currentBudget()[c]||0)/100)+'" required></label>').join("")+'<button class="btn primary" type="submit">Send to approval queue</button></form>')}
function goalModal(g){modal(g?"Update goal":"New goal",'<form id="goalForm" class="stack" data-id="'+(g?.id||"")+'"><label>Goal label<input name="name" maxlength="50" required value="'+esc(g?.name||"")+'"></label><label>Target (₹)<input name="target" type="number" min="0.01" step="0.01" max="1000000000" required value="'+(g?g.target/100:"")+'"></label><label>Saved (₹)<input name="saved" type="number" min="0" step="0.01" max="1000000000" required value="'+(g?g.saved/100:0)+'"></label><button class="btn primary" type="submit">Save goal</button></form>')}
const taskLabels={summary:"Spending summary",categories:"Category breakdown",budget:"Budget review",anomalies:"Anomaly review",recurring:"Recurring candidates",trend:"Monthly trend",quality:"Data quality"};
function detectIntent(q){
 if(/\b(?:otp|pin|password|passcode|cvv|api\s*key|bearer|secret|pay\s+someone|send\s+money|transfer\s+money)\b|@|\d{6,}/i.test(q))return null;
 if(/\b(full audit|everything|all tasks)\b/i.test(q))return Object.keys(taskLabels);
 const specs={summary:/spend|summary|summari|income|expense|cash flow|balance|total/i,categories:/categor|breakdown|where|food|transport|shopping/i,budget:/budget|limit/i,anomalies:/anomal|duplicate|unusual|outlier/i,recurring:/recurr|subscription|repeat/i,trend:/trend|month|histor/i,quality:/quality|review|missing/i};
 const picks=Object.keys(specs).filter(k=>specs[k].test(q));return picks.length?picks:[];
}
function localFacts(intents){
 let f={},t=totals(),b=byCategory();
 for(const i of intents){
  if(i==="summary")f[i]={incomePaise:t.income,expensePaise:t.expense,netPaise:t.net,count:t.count};
  if(i==="categories")f[i]=Object.fromEntries(Object.entries(b).filter(x=>x[1]));
  if(i==="budget")f[i]=Object.entries(currentBudget()).map(([category,limitPaise])=>({category,limitPaise,spentPaise:b[category]||0,remainingPaise:limitPaise-(b[category]||0)}));
  if(i==="anomalies")f[i]=anomalyFacts();
  if(i==="quality")f[i]={reviewCount:anomalyFacts().reviewCount,count:t.count};
  if(i==="recurring")f[i]=recurringFacts();
  if(i==="trend")f[i]=Object.fromEntries(months().filter(p=>state.transactions.some(t=>t.date.startsWith(p))).sort().map(p=>{let x=totals(state.transactions.filter(t=>t.date.startsWith(p)));return [p,{incomePaise:x.income,expensePaise:x.expense}]}));
 }
 return f;
}
function formatFacts(f){
 const parts=[];
 for(const [k,v] of Object.entries(f)){
  let s=taskLabels[k]+"\n";
  if(k==="summary")s+=v.count+" transactions · Income "+rs(v.incomePaise)+" · Expenses "+rs(v.expensePaise)+" · Net "+rs(v.netPaise);
  if(k==="categories")s+=Object.entries(v).map(([c,n])=>c+": "+rs(n)).join("\n")||"No expenses.";
  if(k==="budget")s+=v.map(x=>x.category+": "+rs(x.spentPaise)+" spent / "+rs(x.limitPaise)+" limit; "+rs(x.remainingPaise)+" remaining").join("\n")||"No budgets set.";
  if(k==="anomalies")s+=v.similarRecords+" similar records; "+v.largeExpenses+" large expenses; "+v.reviewCount+" review flags. These are not fraud determinations.";
  if(k==="quality")s+=v.reviewCount+" of "+v.count+" records need review.";
  if(k==="recurring")s+=v.map(x=>x.category+" "+rs(x.amountPaise)+" · "+x.months+" months").join("\n")||"No recurring candidates.";
  if(k==="trend")s+=Object.entries(v).map(([m,x])=>m+": expenses "+rs(x.expensePaise)+", income "+rs(x.incomePaise)).join("\n")||"No history.";
  parts.push(s);
 }
 return parts.join("\n\n");
}
async function run(intents){
 if(busy)return;busy=true;const runRevision=revision;render();
 const payload={period,intents,rows:state.transactions.map(({date,amountPaise,direction,category,needsReview})=>({date,amountPaise,direction,category,needsReview})),budgets:currentBudget(),simulate_failure:fault};
 let r;
 try{
  const response=await fetch("/api/agent/run",{method:"POST",headers:requestHeaders(),body:JSON.stringify(payload),signal:AbortSignal.timeout(22000)});
  if(!response.ok)throw Error("Unavailable");r=await response.json();
  if(!r.verified||!Array.isArray(r.trace)||!r.facts||Object.keys(r.facts).length>intents.length+1||Object.keys(r.facts).some(i=>!Object.hasOwn(taskLabels,i))||intents.some(i=>!Object.hasOwn(r.facts,i)))throw Error("Unverified");
 }catch{
  const f=localFacts(intents);const expense=totals().expense;const valid=Object.values(byCategory()).reduce((a,b)=>a+b,0)===expense;
  r={runtime:"browser-fallback",planner:"local",facts:valid?f:{},verified:valid,recovered:false,trace:stages.map((stage,i)=>({stage,detail:["Validated local records","Prepared selected period","Selected deterministic task plan","Calculated locally","Reconciled category totals","Returned read-only results"][i]}))};
 }
 busy=false;
 if(runRevision!==revision){render();toast("Ledger changed; run the analysis again.","warn");return}
 state.runs.unshift({runtime:r.runtime,planner:r.planner,verified:r.verified,recovered:r.recovered,trace:r.trace,time:new Date().toLocaleString()});state.runs=state.runs.slice(0,30);save();
 chat.push({role:"assistant",text:monthLabel(period)+" · Analysis\n\n"+(r.verified?formatFacts(r.facts):"Verification failed; results withheld.")+"\n\nEngine: "+r.runtime+" / "+r.planner+(r.recovered?" · Fault recovered":"")});
 render();toast(r.verified?"Workflow complete":"Verification failed",r.verified?"":"warn");
}
async function checkEngine(){try{let r=await fetch("/api/status",{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error();engine=await r.json()}catch{engine=null}render()}
function queueProposal(p,snapshot){
 if(!p||!["budget","category_edit"].includes(p.kind))return false;
 if(p.kind==="budget"){
  if(!/^(19\d{2}|20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(p.period)||!p.limits||Object.keys(p.limits).some(k=>!cats.includes(k))||Object.values(p.limits).some(v=>!Number.isSafeInteger(v)||v<0||v>100000000000))return false;
  state.approvals.push({id:uid(),kind:"budget",targetPeriod:p.period,title:"Budget proposal · "+monthLabel(p.period),summary:Object.entries(p.limits).map(([c,v])=>c+": "+rs(v)).join(" · "),payload:{...p.limits},status:"pending"});
  return true;
 }
 if(!Number.isInteger(p.row_index)||!cats.includes(p.to_category)||!cats.includes(p.from_category))return false;
 const old=snapshot[p.row_index];if(!old||old.direction!=="expense"||old.category!==p.from_category||old.date!==p.date||old.amountPaise!==p.amount_paise||old.note!==p.purpose)return false;
 const t=state.transactions.find(x=>x.id===old.id);
 if(!C.sameRecord(t,old))return false;
 state.approvals.push({id:uid(),kind:"category_edit",title:"Category correction",summary:old.date+" · "+old.note+" · "+rs(old.amountPaise)+" · "+old.category+" → "+p.to_category,recordId:old.id,expected:{date:old.date,amountPaise:old.amountPaise,direction:old.direction,category:old.category,note:old.note},newCategory:p.to_category,status:"pending"});
 return true;
}
function decideApproval(p,approve){
 if(!approve){p.status="rejected";return true}
 if(p.kind==="category_edit"){
  const t=state.transactions.find(x=>x.id===p.recordId);
  if(!C.sameRecord(t,p.expected)||!cats.includes(p.newCategory)){p.status="stale";toast("Record changed or was removed. Create a fresh proposal.","warn");return false}
  t.category=p.newCategory;t.needsReview=false;p.status="approved";ledgerChanged();return true;
 }
 const month=p.targetPeriod||period;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!p.payload||Object.entries(p.payload).some(([k,v])=>!cats.includes(k)||!Number.isSafeInteger(v)||v<0||v>100000000000)){p.status="stale";return false}
 state.monthBudgets[month]={...p.payload};p.status="approved";revision++;period=month;return true;
}
async function ask(q){
 if(busy)return;
 q=String(q||"").trim().slice(0,400);if(!q)return;
 if(/[@]|\d{6,}|\b(?:otp|pin|password|passcode|cvv|api[\s_-]*key|bearer|secret|ifsc|upi\s*id|account\s*(?:no|number)|send\s+money|transfer\s+money|pay\s+someone|buy\s+stocks|invest(?:ment|ing)?|gambl(?:e|ing)|betting)\b/i.test(q)){
  chat.push({role:"assistant",text:"Sensitive details, investment requests and payment actions are not supported. Ask about your recorded expenses or budgets instead."});go("assistant");return;
 }
 const snapshot=state.transactions.map(t=>({...t})),started=revision,activePeriod=period;
 const payload={question:q,period:activePeriod,allow_model:!!engine?.llmConfigured,previous:previousTool,rows:snapshot.map(({date,amountPaise,direction,category,needsReview,note})=>({date,amountPaise,direction,category,needsReview,purpose:note})),budgets:currentBudget()};
 chat.push({role:"user",text:q});busy=true;go("assistant");
 let r;
 try{
  const response=await fetch("/api/copilot/run",{method:"POST",headers:requestHeaders(),body:JSON.stringify(payload),signal:AbortSignal.timeout(engine?.llmConfigured?45000:28000)});
  if(response.status===429||response.status===503){busy=false;chat.push({role:"assistant",text:"The demo is busy. Please wait briefly before trying again."});render();return;}if(!response.ok)throw Error("Copilot unavailable");r=await response.json();
  if(!r.verified||!Array.isArray(r.results)||r.results.length>4||!Array.isArray(r.trace)||!Array.isArray(r.plan?.calls))throw Error("Verification failed");
 }catch{
  busy=false;
  if(started!==revision){render();return}
  const intents=detectIntent(q);
  if(intents?.length){chat.push({role:"assistant",text:"Conversational backend unavailable. Running the existing basic analytics fallback."});render();await run(intents);return}
  chat.push({role:"assistant",text:"Start the Python server to use conversational tools, charts and proposals. The basic dashboard remains available offline."});render();return;
 }
 busy=false;if(started!==revision){render();toast("Ledger or period changed; run the analysis again.","warn");return}
 for(const item of r.results){
  // Server results are untrusted for mutations; require explicit wording and queue only validated proposals.
  const explicitEdit=/\b(change|edit|correct|reclassify|recategorize|categorise|categorize|move|set)\b/i.test(q);
  const explicitBudget=/budget/i.test(q)&&/plan|propose|allocat|create|draft|prepare|suggest|next month|budget for/i.test(q);
  if(item.proposal&&(item.proposal.kind==="budget"?explicitBudget:explicitEdit))item.proposalQueued=queueProposal(item.proposal,snapshot);
  if(item.proposal&&!item.proposalQueued)item.lines=[...(Array.isArray(item.lines)?item.lines:[]),"No change request was queued. Review the inputs and ask again."];
  delete item.proposal;
 }
 const plan=r.plan.calls[0];previousTool=plan&&["aggregate","summary","report"].includes(plan.tool)?plan:previousTool;
 state.runs.unshift({runtime:r.runtime,planner:r.planner,verified:r.verified,recovered:false,trace:r.trace,time:new Date().toLocaleString()});state.runs=state.runs.slice(0,30);save();
 chat.push({role:"assistant",text:(r.results.length?"Verified analysis":"I couldn't map this request to the supported data tools. Try a date range, category, purpose, comparison, report, forecast, or explicit category correction.")+" · "+r.runtime+" / "+r.planner,results:r.results});
 render();
}

document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action],[data-page]");if(!b)return;if(b.dataset.page){go(b.dataset.page);return}
 const a=b.dataset.action,id=b.dataset.id;
 if(a==="close"){close();return}if(a==="ledger"){ledgerSource="all";ledgerAllMonths=false;go("transactions")}if(a==="statements")go("statements");
 if(a==="import")importModal();if(a==="template")download("statement-template.csv","Date,Narration,Debit,Credit\n");
 if(a==="preview"){const input=$("#importFile"),file=input.files[0],paste=$("#importText").value;if(file&&file.size>5000000){toast("File too large","warn");return}try{const text=file?await file.text():paste;if($("#importFile")===input)previewImport(text)}catch{toast("Unable to read file","warn")}}
 if(a==="commit-import"&&staged){
  const wasReplacement=!!replaceSource;
  try{const batch=S.commit(state,staged,{sourceId:replaceSource,label:$("#statementLabel").value});
   const recordedMonths=S.records(state,batch.id).map(t=>t.date.slice(0,7)).sort();
   if(!wasReplacement||!recordedMonths.includes(period))period=recordedMonths.at(-1);
   statementScope="transactions";ledgerChanged();save();close();go("statements");toast(wasReplacement?"Statement replaced.":"Statement imported and organized by month.");
  }catch(error){toast(error.message,"warn")}
 }
 if(a==="statement-scope"){statementScope=b.dataset.scope;render()}
 if(a==="statement-ledger"){ledgerSource=id;ledgerAllMonths=true;filter="all";search="";go("transactions")}
 if(a==="replace-statement")importModal(id);
 if(a==="rename-statement"){const s=state.statements.find(x=>x.id===id);if(s)modal("Rename statement",'<form id="renameForm" class="stack" data-id="'+esc(id)+'"><label>Private display label<input name="label" maxlength="60" required value="'+esc(s.label)+'"></label><button type="submit" class="btn primary">Save label</button></form>')}
 if(a==="statement-export"){const s=state.statements.find(x=>x.id===id);if(s)download(s.label.replace(/[^a-zA-Z0-9_-]+/g,"-")+".csv",P.toCSV(S.records(state,id)))}
 if(a==="delete-statement"||a==="delete-statement-month"){
  const s=state.statements.find(x=>x.id===id),month=a==="delete-statement-month"?period:null;if(s){
   const n=S.records(state,id,month).length;
   modal(month?"Delete month records?":"Delete entire statement?",'<p>'+esc(month?"Remove "+n+" records from "+monthLabel(month)+" only. Other months are preserved.":"Remove "+s.label+" and all "+n+" linked records across every month.")+'</p>'+btn("Cancel","close")+btn("Confirm deletion","confirm-statement-delete","trash","danger",'data-id="'+esc(id)+'" data-month="'+(month||"")+'"'));
  }
 }
 if(a==="confirm-statement-delete"){
  try{const n=S.remove(state,id,b.dataset.month||null);if(!state.statements.some(s=>s.id===id)&&ledgerSource===id)ledgerSource="all";ledgerChanged();save();close();go("statements");toast(n+" linked records deleted.")}catch(error){toast(error.message,"warn")}
 }
 if(a==="add")transactionModal();if(a==="edit")transactionModal(state.transactions.find(t=>t.id===id));
 if(a==="delete")modal("Delete record?",'<p>This removes the local record.</p>'+btn("Delete","delete-confirm","trash","danger",'data-id="'+id+'"'));
 if(a==="delete-confirm"){state.transactions=state.transactions.filter(t=>t.id!==id);ledgerChanged();save();close();render()}
 if(a==="filter"){filter=$("#filter").value;search=$("#search").value;ledgerSource=$("#ledgerSource").value;ledgerAllMonths=$("#ledgerMonths").value==="all";render()}
 if(a==="budgets")budgetModal();if(a==="approve"||a==="reject"){let p=state.approvals.find(x=>x.id===id&&x.status==="pending");if(p){decideApproval(p,a==="approve");save();render()}}
 if(a==="goal")goalModal();if(a==="goal-edit")goalModal(state.goals.find(x=>x.id===id));if(a==="goal-delete"){state.goals=state.goals.filter(x=>x.id!==id);save();render()}
 if(a==="export-ledger")download("hisab-kitab-ledger.csv",P.toCSV(ledgerRows()));
 if(a==="export")download("hisab-kitab-"+period+".csv",P.toCSV(txs()));
 if(a==="report")download("hisab-kitab-"+period+".json",JSON.stringify({period,totals:totals(),byCategory:byCategory()},null,2),"application/json");
 if(a==="fault"){fault=!fault;render();toast(fault?"Demo fault enabled":"Demo fault disabled")}
 if(a==="audit"){go("agents");run(Object.keys(taskLabels))}
 if(a==="budget-run"){go("assistant");run(["budget"])}if(a==="recurring-run"){go("assistant");run(["recurring"])}
 if(a==="ask")ask(b.dataset.query);
 if(a==="chat-export"){const msg=chat[Number(b.dataset.index)];if(msg?.results)download("hisab-kitab-verified-report.json",JSON.stringify({results:msg.results},null,2),"application/json")}
 if(a==="check-engine")checkEngine();
 if(a==="toggle"){let k=b.dataset.key;if(k==="theme")state.theme=state.theme==="dark"?"light":"dark";else if(["reduce","large","contrast"].includes(k))state[k]=!state[k];save();render()}
 if(a==="period"){if(period!==b.dataset.period){period=b.dataset.period;revision++;previousTool=null;ledgerAllMonths=false;simResult=null;}close();render()}
 if(a==="reset-all")modal("Erase workspace?",'<p>This permanently removes this version’s local statements, ledger, budgets, goals and workflow history.</p>'+btn("Erase","erase-confirm","trash","danger"));
 if(a==="erase-confirm"){localStorage.removeItem(KEY);state=fresh();period=today().slice(0,7);ledgerSource="all";ledgerAllMonths=false;statementScope="transactions";ledgerChanged();close();go("overview")}
});
document.addEventListener("submit",e=>{
 const f=e.target;if(!["renameForm","txnForm","budgetForm","goalForm","simForm","splitForm","chatForm"].includes(f.id))return;e.preventDefault();const d=Object.fromEntries(new FormData(f));
 if(f.id==="renameForm"){try{S.rename(state,f.dataset.id,d.label);save();close();render();toast("Statement renamed.")}catch(error){toast(error.message,"warn")}}
 if(f.id==="txnForm"){
  const date=P.dateISO(d.date),amountPaise=P.amountPaise(d.amount),n=P.cleanNote(d.note,{explicit:true});if(!date||!amountPaise||amountPaise<1)return toast("Invalid date or amount","warn");
  const category=d.direction==="income"?"Income":cats.includes(d.category)?d.category:n.category==="Income"?"Other":n.category;
  const existing=state.transactions.find(x=>x.id===f.dataset.id);
  const t={id:f.dataset.id||uid(),...(existing?.sourceId?{sourceId:existing.sourceId}:{}),date,amountPaise,direction:d.direction==="income"?"income":"expense",category,note:n.note,needsReview:n.needsReview&&d.category==="Auto"};
  if(f.dataset.id)state.transactions=state.transactions.map(x=>x.id===t.id?t:x);else if(state.transactions.length<10000)state.transactions.push(t);else return toast("Ledger limit reached","warn");period=date.slice(0,7);ledgerChanged();save();close();go("transactions");
 }
 if(f.id==="budgetForm"){let payload={};for(const c of cats){let a=P.amountPaise(d[c]);if(a===null||a<0)return toast("Invalid limit","warn");if(a)payload[c]=a}state.approvals.push({id:uid(),kind:"budget",targetPeriod:period,title:"Update budget limits · "+monthLabel(period),summary:cats.map(c=>c+": "+rs(payload[c]||0)).join(" · "),payload,status:"pending"});save();close();go("approvals")}
 if(f.id==="goalForm"){let target=P.amountPaise(d.target),saved=P.amountPaise(d.saved);if(!target||target<1||saved===null||saved<0)return;let name=d.name.trim();if(!name||/[@]|\d{6,}|\b(otp|pin|password|api key)\b/i.test(name))return toast("Use a non-sensitive goal label","warn");let g={id:f.dataset.id||uid(),name,target,saved};if(f.dataset.id)state.goals=state.goals.map(x=>x.id===g.id?g:x);else state.goals.push(g);save();close();render()}
 if(f.id==="simForm"){let percent=Number(d.percent),n=Number(d.months);if(percent<0||percent>100||n<1||n>60)return;let monthly=Math.round(totals().expense*percent/100);simResult={monthly,total:monthly*n};render()}
 if(f.id==="splitForm"){let a=P.amountPaise(d.amount),n=Number(d.people);if(!a||a<1||!Number.isInteger(n)||n<2||n>50)return;let base=Math.floor(a/n),extra=a%n;splitResult=Array.from({length:n},(_,i)=>base+(i<extra?1:0));render()}
 if(f.id==="chatForm"&&!busy){let q=d.query;f.reset();ask(q)}
});
$("#menuBtn").addEventListener("click",()=>{$("#sidebar").classList.add("open");$("#overlay").classList.add("show")});
$("#closeNav").addEventListener("click",closeNav);$("#overlay").addEventListener("click",closeNav);
$("#judgeDemoBtn").addEventListener("click",()=>{go("agents");run(Object.keys(taskLabels))});
$("#periodBtn").addEventListener("click",()=>modal("Choose month",'<div class="stack">'+months().map(p=>btn(monthLabel(p),"period","calendar",p===period?"primary":"",'data-period="'+p+'"')).join("")+'</div>'));
$("#notifyBtn").addEventListener("click",()=>modal("Review notifications",row("Pending approvals",String(pending().length))+row("Records needing review",String(anomalyFacts().reviewCount))));
$("#themeBtn").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";save();render()});
for(const [id,n] of Object.entries({calendarIcon:"calendar",bellIcon:"bell",safeIcon:"shield",settingsIcon:"settings",sparkIcon:"bolt"}))$("#"+id).innerHTML=icon(n,17);
document.addEventListener("keydown",e=>{if(e.key==="Escape"){close();closeNav()}});
let pointer,raf=false;
document.addEventListener("pointermove",e=>{if(e.pointerType==="touch"||state.reduce||matchMedia("(prefers-reduced-motion: reduce)").matches)return;pointer={x:e.clientX,y:e.clientY};const c=e.target.closest(".card");if(c){const r=c.getBoundingClientRect();c.style.setProperty("--mouse-x",e.clientX-r.left+"px");c.style.setProperty("--mouse-y",e.clientY-r.top+"px")}if(!raf){raf=true;requestAnimationFrame(()=>{$("#aura").style.left=pointer.x+"px";$("#aura").style.top=pointer.y+"px";raf=false})}});
document.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||state.reduce||matchMedia("(prefers-reduced-motion: reduce)").matches)return;const r=document.createElement("div");r.className="ripple";r.style.left=e.clientX+"px";r.style.top=e.clientY+"px";document.body.append(r);setTimeout(()=>r.remove(),700)});
render();checkEngine();
