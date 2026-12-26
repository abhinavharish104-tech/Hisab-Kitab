/* Sanitized statement-batch management. Does not persist original file bytes or names. */
(function(root){
"use strict";
const MAX_ROWS=10000;
const id=()=>root.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const validID=v=>typeof v==="string"&&/^[a-zA-Z0-9-]{6,100}$/.test(v);
const monthOf=t=>t.date.slice(0,7);
function localDate(value=new Date()){
 const d=new Date(value);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
const uploadMonth=s=>localDate(s.importedAt).slice(0,7);
function safeLabel(value){
 const s=String(value??"").trim();
 if(!s||s.length>60||!/^[\p{L}\p{N} _()-]+$/u.test(s)||/\d{5,}|\b(?:otp|pin|password|passcode|cvv|secret|api key|account|ifsc|utr|vpa)\b/i.test(s))throw Error("Use a short non-sensitive label, such as December statement.");
 return s;
}
function labelDefault(state){return "Statement "+String((state.statementSeq||0)+1).padStart(3,"0")}
function restore(state){
 const source=Array.isArray(state.statements)?state.statements:[];
 state.statements=source.filter(s=>s&&validID(s.id)&&typeof s.importedAt==="string"&&!isNaN(Date.parse(s.importedAt))).map((s,i)=>{
  let label;try{label=safeLabel(s.label)}catch{label="Statement "+String(i+1).padStart(3,"0")}
  return {id:s.id,label,importedAt:new Date(s.importedAt).toISOString(),updatedAt:s.updatedAt&&!isNaN(Date.parse(s.updatedAt))?new Date(s.updatedAt).toISOString():new Date(s.importedAt).toISOString(),rejected:Number.isSafeInteger(s.rejected)&&s.rejected>=0?s.rejected:0};
 });
 state.statementSeq=Math.max(Number.isSafeInteger(state.statementSeq)?state.statementSeq:0,state.statements.length);
 const seen=new Set(state.statements.map(s=>s.id));
 for(const t of state.transactions){if(!seen.has(t.sourceId))delete t.sourceId;}
 return state;
}
function records(state,sourceId,month=null){return state.transactions.filter(t=>t.sourceId===sourceId&&(!month||monthOf(t)===month))}
function info(state,s,period){
 const all=records(state,s.id),current=all.filter(t=>monthOf(t)===period);
 const income=current.filter(t=>t.direction==="income").reduce((a,t)=>a+t.amountPaise,0);
 const expense=current.filter(t=>t.direction==="expense").reduce((a,t)=>a+t.amountPaise,0);
 return {...s,total:all.length,monthCount:current.length,months:[...new Set(all.map(monthOf))].sort(),income,expense};
}
function list(state,period,scope="transactions"){
 return state.statements.map(s=>info(state,s,period)).filter(s=>scope==="all"||scope==="uploaded"&&uploadMonth(s)===period||scope==="transactions"&&s.monthCount>0).sort((a,b)=>b.importedAt.localeCompare(a.importedAt));
}
function commit(state,parsed,{sourceId=null,label=null,now=new Date().toISOString()}={}){
 if(!parsed||!Array.isArray(parsed.records)||!parsed.records.length)throw Error("No valid records to import.");
 const old=sourceId?state.statements.find(s=>s.id===sourceId):null;
 if(sourceId&&!old)throw Error("Statement no longer exists.");
 const remaining=sourceId?state.transactions.filter(t=>t.sourceId!==sourceId):state.transactions.slice();
 if(remaining.length+parsed.records.length>MAX_ROWS)throw Error("Ledger limit is 10,000 rows.");
 const name=safeLabel(label||old?.label||labelDefault(state));
 const batchId=old?.id||id(), stamp=new Date(now).toISOString();
 const batch={id:batchId,label:name,importedAt:old?.importedAt||stamp,updatedAt:stamp,rejected:parsed.rejected||0};
 const insert=parsed.records.map(t=>({id:id(),sourceId:batchId,date:t.date,amountPaise:t.amountPaise,direction:t.direction,category:t.category,note:t.note,needsReview:!!t.needsReview}));
 // Change state only after all validation and object construction succeed.
 state.transactions=[...remaining,...insert];
 if(old)state.statements=state.statements.map(s=>s.id===batchId?batch:s);
 else{state.statements.push(batch);state.statementSeq=(state.statementSeq||0)+1;}
 return batch;
}
function rename(state,sourceId,label){const s=state.statements.find(s=>s.id===sourceId);if(!s)throw Error("Statement no longer exists.");s.label=safeLabel(label);s.updatedAt=new Date().toISOString();return s;}
function remove(state,sourceId,month=null){
 const s=state.statements.find(s=>s.id===sourceId);if(!s)throw Error("Statement no longer exists.");
 const count=records(state,sourceId,month).length;
 state.transactions=state.transactions.filter(t=>t.sourceId!==sourceId||month&&monthOf(t)!==month);
 if(!month||!records(state,sourceId).length)state.statements=state.statements.filter(s=>s.id!==sourceId);
 else s.updatedAt=new Date().toISOString();
 return count;
}
root.HKStatements={localDate,uploadMonth,restore,safeLabel,labelDefault,records,list,info,commit,rename,remove};
if(typeof module!=="undefined")module.exports=root.HKStatements;
})(typeof globalThis!=="undefined"?globalThis:window);
