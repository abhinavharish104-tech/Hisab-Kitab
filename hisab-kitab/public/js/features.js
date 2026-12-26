"use strict";
// Reminder approval, AI categoriser approval and due/budget alerts.
let suggestions={};
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action;
 if(a==="reminders")ask("Remind me about upcoming bills");
 if(a==="ics"){
  const items=JSON.parse(b.dataset.items);state.reminders=items;save();
  const ev=items.map((x,i)=>["BEGIN:VEVENT","UID:hk-"+i+"-"+x.due+"@hisabkitab","DTSTAMP:"+new Date().toISOString().replace(/[-:]|\.\d+/g,""),"DTSTART;VALUE=DATE:"+x.due.replace(/-/g,""),"RRULE:FREQ=MONTHLY","SUMMARY:Pay "+x.title+" (Rs "+x.amountPaise/100+")","BEGIN:VALARM","TRIGGER:-P1D","ACTION:DISPLAY","DESCRIPTION:Payment due tomorrow","END:VALARM","END:VEVENT"].join("\r\n"));
  download("hisab-kitab-reminders.ics",["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//HisabKitab//EN",...ev,"END:VCALENDAR"].join("\r\n"),"text/calendar");
  toast("Reminders saved. Open the .ics file to add them to your calendar.");
 }
 if(a==="ai-cat"){
  const notes=[...new Set(state.transactions.filter(t=>t.needsReview&&t.direction==="expense"&&!/^Payee |not available/.test(t.note)).map(t=>t.note))].slice(0,40);
  if(!notes.length)return toast("No unclear notes to categorise.");
  try{const r=await fetch("/api/categorise",{method:"POST",headers:requestHeaders(),body:JSON.stringify({notes})});if(!r.ok)throw 0;suggestions=(await r.json()).categories}catch{suggestions={}}
  const list=Object.entries(suggestions);if(!list.length)return toast("No suggestions. Check the Gemini key or try later.","warn");
  const esc2=s=>String(s).replace(/[&<>"]/g,c=>"&#"+c.charCodeAt(0)+";");
  modal("Approve AI categories",list.map(([n,c])=>"<p>"+esc2(n)+" → <b>"+esc2(c)+"</b></p>").join("")+'<button class="btn primary" data-action="ai-apply">Approve all</button>');
 }
 if(a==="ai-apply"){
  for(const t of state.transactions)if(t.direction==="expense"&&t.needsReview&&Object.hasOwn(suggestions,t.note)){t.category=suggestions[t.note];t.needsReview=false}
  ledgerChanged();save();close();render();toast("Categories updated.");
 }
});
setTimeout(()=>{
 const soon=(state.reminders||[]).filter(x=>{const d=(new Date(x.due)-Date.now())/864e5;return d>-1&&d<=3});
 const spent=byCategory(),over=Object.entries(currentBudget()).filter(([c,l])=>l>0&&spent[c]>=0.8*l).map(x=>x[0]);
 if(soon.length||over.length)toast([soon.length?soon.length+" payment(s) due within 3 days":"",over.length?"Budget 80% used: "+over.join(", "):""].filter(Boolean).join(". "),"warn");
},800);

// Gemini chat: answers from summaries of the uploaded statement (no IDs, no payee names).
function chatData(){
 const months={};
 for(const t of state.transactions){
  const m=months[t.date.slice(0,7)]??={income:0,spent:0,count:0,categories:{},notes:{}},r=t.amountPaise/100;m.count++;
  if(t.direction==="income"){m.income+=r;continue}
  m.spent+=r;m.categories[t.category]=(m.categories[t.category]||0)+r;
  const n=/^Payee /.test(t.note)?"payment without note":t.note;m.notes[n]=(m.notes[n]||0)+r;
 }
 const recent=Object.keys(months).sort().slice(-12);
 return JSON.stringify({today:today(),selectedMonth:period,budgets:Object.fromEntries(Object.entries(currentBudget()).map(([c,v])=>[c,v/100])),
  months:recent.map(k=>({month:k,...months[k],notes:Object.entries(months[k].notes).sort((a,b)=>b[1]-a[1]).slice(0,25)}))}).slice(0,30000);
}
const toolAsk=ask;
ask=async function(q){
 const command=/chart|graph|remind|report|change|reclassify|recategori[sz]e|(create|propose|draft).*budget/i.test(q);
 if(busy)return;
 if(command||!engine?.llmConfigured||!state.transactions.length)return toolAsk(q);
 const history=chat.filter(m=>m.ai).slice(-6).map(m=>({role:m.role,text:m.text}));
 busy=true;go("assistant");let answer=null;
 try{const r=await fetch("/api/chat",{method:"POST",headers:requestHeaders(),body:JSON.stringify({question:q,data:chatData(),history}),signal:AbortSignal.timeout(30000)});if(r.ok)answer=(await r.json()).answer}catch{}
 busy=false;
 if(!answer){toast("Gemini did not answer. Showing calculated results instead.","warn");return toolAsk(q)}
 chat.push({role:"user",text:q,ai:true},{role:"assistant",text:answer+"\n\n(AI answer by Gemini. Check important figures on the dashboard.)",ai:true});render();
};
