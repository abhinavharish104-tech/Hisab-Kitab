const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const nodes=new Map(),storage={},calls=[];
function el(){return {innerHTML:"",textContent:"",value:"",files:[],style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},dataset:{},addEventListener(){},focus(){},append(){},scrollHeight:0}}
const context={console,Date,Map,Set,localStorage:{getItem:k=>storage[k]||null,setItem(k,v){storage[k]=v},removeItem(k){delete storage[k]}},document:{querySelector(s){if(!nodes.has(s))nodes.set(s,el());return nodes.get(s)},body:el(),documentElement:el(),addEventListener(){},createElement:el},window:{scrollTo(){}},setTimeout(){},matchMedia:()=>({matches:false}),requestAnimationFrame(){},AbortSignal,fetch:async(url,opts)=>{calls.push({url,opts});throw Error("offline")}};
vm.createContext(context);
for(const file of ["privacy.js","statements.js","copilot.js","app.js"])vm.runInContext(fs.readFileSync(require("path").join(__dirname,"../public/js",file),"utf8"),context);
const ev=s=>vm.runInContext(s,context);
(async()=>{
 assert.equal(ev("state.transactions.length"),0);assert.equal(ev("state.statements.length"),0);assert.equal(ev("totals().income"),0);assert.equal(ev("totals().expense"),0);assert.equal(ev("totals().net"),0);assert.equal(ev("Object.keys(state.budgets).length"),0);assert.equal(ev("state.approvals.length"),0);
 assert.equal(ev("Object.values(views).filter(f=>f().length>100).length"),14);
 ev('period="2026-12"; state.transactions=HKPrivacy.parseImport("Date,Narration,Debit,Credit\\n26/12/2026,UPI/DR/123456789012/TEST PAYEE/example@upi/pani puri,60,").records.map(t=>({...t,id:uid()})); save()');
 assert.equal(ev("totals().expense"),6000);
 ev('S.commit(state,HKPrivacy.parseImport("Date,Note,Amount,Type\\n2026-11-01,tea,20,expense\\n2026-12-02,books,100,expense"),{now:"2026-12-26T10:00:00Z"});save()');
 assert.equal(ev("totals().expense"),16000);
 assert.equal(ev('S.list(state,"2026-11").length'),1);
 assert.equal(ev('S.list(state,"2026-12").length'),1);
 assert(ev('monthlyStatements()').includes("Delete selected month"));
 ev('S.remove(state,state.statements[0].id,"2026-12");save()');
 assert.equal(ev("totals().expense"),6000);
 
 await ev('run(["summary","quality"])');
 assert.equal(ev("state.runs[0].verified"),true);
 assert.equal(ev("state.runs[0].runtime"),"browser-fallback");
 assert.equal(ev("state.runs[0].trace.length"),6);
 assert(!JSON.stringify(storage).includes("example@upi"));
 const payload=JSON.parse(calls.find(x=>x.url==="/api/agent/run").opts.body);
 assert(!("note" in payload.rows[0]));assert(!("sourceId" in payload.rows[0]));
 assert(!JSON.stringify(payload).includes("pani puri"));
 ev('ask("my OTP is 123456")');
 assert(!ev('JSON.stringify(chat)').includes("123456"));
 assert.equal(ev('detectIntent("full audit").length'),7);
 // Simulate the verified conversation endpoint; check proposals never apply automatically.
 context.fetch=async(url,opts)=>{
   calls.push({url,opts});
   if(url!=="/api/copilot/run") throw Error("not supported");
   const p=JSON.parse(opts.body);
   if(p.question.includes("Change"))return {ok:true,json:async()=>({runtime:"sequential-fallback",planner:"local",verified:true,trace:[],plan:{calls:[{tool:"edit_category"}]},results:[{title:"Correction",lines:["Review"],proposal:{kind:"category_edit",row_index:0,from_category:"Food",to_category:"Shopping",date:p.rows[0].date,amount_paise:6000,purpose:"pani puri"}}]})};
   if(p.question.includes("budget"))return {ok:true,json:async()=>({runtime:"sequential-fallback",planner:"local",verified:true,trace:[],plan:{calls:[{tool:"budget_proposal"}]},results:[{title:"Budget",lines:["Review"],proposal:{kind:"budget",period:"2027-01",limits:{Food:10000}}}]})};
   return {ok:true,json:async()=>({runtime:"sequential-fallback",planner:"local",verified:true,trace:[],plan:{calls:[{tool:"aggregate"}]},results:[{title:"Chart",lines:["Verified"],chart:{type:"bar",labels:["2026-12"],values:[6000],unit:"paise"},table:[{label:"2026-12",value:6000,unit:"paise"}]}]})};
 };
 await ev('ask("Compare all months as a bar chart")');
 assert(ev('assistant()').includes('role="img"'));
 assert(ev('assistant()').includes('View data'));
 const cp=JSON.parse(calls.filter(x=>x.url==="/api/copilot/run").at(-1).opts.body);
 assert.equal(cp.allow_model,false);assert(!("sourceId" in cp.rows[0]));assert(!("id" in cp.rows[0]));
 await ev('ask("Change INR 60 pani puri to Shopping")');
 assert.equal(ev('state.transactions[0].category'),"Food");
 assert.equal(ev('state.approvals.at(-1).status'),"pending");
 assert.equal(ev('decideApproval(state.approvals.at(-1),true)'),true);
 assert.equal(ev('state.transactions[0].category'),"Shopping");
 await ev('ask("Create a budget for next month")');
 assert.equal(ev('Object.keys(state.monthBudgets).length'),0);
 assert.equal(ev('decideApproval(state.approvals.at(-1),true)'),true);
 assert.equal(ev('state.monthBudgets["2027-01"].Food'),10000);
 assert.equal(ev('period'),"2027-01");
 assert.equal(ev('currentBudget("2026-12").Food'),undefined);
 assert(!ev('HKCopilot.chart({type:"bar",unit:"paise",labels:["<script>"],values:[100]})').includes("<script>"));
 console.log("PASS: zero initial state, 14 rendered views, offline workflow, metadata-free API requests, credential guard.");
})().catch(e=>{console.error(e);process.exitCode=1});
