/* Local-only statement parsing. No raw narration, account data, or UPI identifiers are persisted. */
(function(root) {
"use strict";
const patterns = {
 Food:/\b(pani\s*puri|golgappa|food|lunch|dinner|breakfast|snacks?|tea|coffee|chai|grocer(?:y|ies)|vegetables?|fruit|meal|pizza|burger|biryani|canteen|dosa|idli|milk|samosa|ice\s*cream)\b/i,
 Transport:/\b(bus|metro|train|taxi|cab|auto(?:\s*fare)?|fuel|petrol|parking|transport|fare)\b/i,
 Shopping:/\b(shopping|clothes|shirt|shoes|stationery|electronics|gift|household)\b/i,
 Bills:/\b(electricity|water\s*bill|internet|recharge|broadband|utility|rent|phone\s*bill)\b/i,
 Entertainment:/\b(movie|cinema|music|subscription|streaming|concert|game)\b/i,
 Health:/\b(medicine|pharmacy|doctor|medical|hospital|clinic|health)\b/i,
 Education:/\b(books?|course|tuition|college\s*fee|school\s*fee|printing|exam\s*fee|education)\b/i,
 Income:/\b(salary|stipend|scholarship|refund|allowance|reimbursement)\b/i
};
const categories=['Food','Transport','Shopping','Bills','Entertainment','Health','Education','Other','Income'];
const blocked=/[@]|\b(?:upi|vpa|utr|imps|neft|rtgs|ifsc|a\/c|account|bank|kotak|hdfc|icici|sbi|axis|paytm|phonepe|gpay|google\s*pay|bhim|password|passcode|otp|pin|cvv|api\s*key|bearer|secret)\b|\d{4,}|https?:|\b[A-Z]{4}0[A-Z0-9]{6}\b/i;
const unknown='Payment note not available';
// UPI narration -> the note only; if there is no note, the payee name. IDs are discarded.
function fromNarration(s){
 const p=s.split('/').map(x=>x.trim());
 if(/^(ATL|ATW|NWD|ATM)$/i.test(p[0]))return 'ATM cash withdrawal';
 if(/^(PCD|POS|ECOM)$/i.test(p[0])&&p[2])return 'Payee '+p[2];
 if(p[0].toUpperCase()!=="UPI"||(p.length<=4&&/^(DR|CR)$/i.test(p[1])))return p[p.length-1];
 let name='',note='';
 if(/^(DR|CR)$/i.test(p[1])){name=p[3]||'';
  const i=p.findIndex(x=>x.includes('@')), rest=p.slice(i>=0?i+1:5);
  note=(rest.length>1?rest.slice(1).join(' '):rest[0]||'').trim();
  if(/bank|^(SBI|HDFC|ICICI|AXIS|KOTAK|PNB|BOB|[A-Z]{4})$/i.test(rest.length>1?'':note)&&!/^(food|milk|rent|taxi|auto|book|game|fees|gift)$/i.test(note))note='';}
 else{name=p[1]||'';note=p.length>3?p[p.length-1]:'';}
 return note&&!/^(upi|na$|-+$|no ?remarks?|paid via|paid secure|sent (from|using|via)|pay via|payment (to|for|from)|commerce pay)/i.test(note)?note:name?'Payee '+name:'';
}
function cleanNote(raw, {explicit=false}={}) {
 const original=String(raw??'').trim();
 // Only final slash component from a narration. Never use an arbitrary payee field.
 let value=explicit?original:fromNarration(original);
 value=value.normalize('NFKC').trim();
 // Conservative allowlist: only recognized purpose words/phrases, not arbitrary names.
 if(!value || value.length>100 || blocked.test(value)) return {note:unknown,category:'Other',needsReview:true};
 let matched=[];
 for(const [cat,rx] of Object.entries(patterns)){const m=value.match(rx);if(m)matched.push([cat,m[0].toLowerCase()]);}
 const text=value.replace(/[^\p{L}\p{N}_ /'-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,100);
 if(!matched.length)return {note:text||unknown,category:'Other',needsReview:true};
 // Store recognized purpose only, not adjacent words that may be names or identifiers.
 return {note:text,category:matched[0][0],needsReview:false};
}
function dateISO(s){
 s=String(s??'').trim().split('T')[0]; s=s.replace(/\s+\d{1,2}:\d{2}.*$/,''); let m=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/),y,mo,d;
 if(m){[,y,mo,d]=m.map(Number);} else if((m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))){[,d,mo,y]=m.map(Number);if(y<100)y+=2000;}
 else if((m=s.match(/^(\d{1,2})[- ]([a-z]{3,9})[- ,]+(\d{2}|\d{4})$/i))){d=+m[1];mo=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m[2].slice(0,3).toLowerCase())+1;y=+m[3];if(y<100)y+=2000;}
 else return null;
 if(y<1900||y>2100||mo<1||mo>12||d<1||d>new Date(Date.UTC(y,mo,0)).getUTCDate())return null;
 return [y,String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
}
function amountPaise(s){
 const v=String(s??'').trim().replace(/(?:INR|Rs\.?|₹)/gi,'').replace(/,/g,'').replace(/\s/g,'').replace(/^\((.*)\)$/,'-$1');
 if(!/^[+-]?\d+(?:\.\d{1,2})?$/.test(v))return null;
 const a=Math.round(Number(v)*100);return Number.isSafeInteger(a)&&Math.abs(a)<=100000000000?a:null;
}
function parseRows(text,delimiter){
 const rows=[];let line=[],cell='',quote=false;
 for(let i=0;i<text.length;i++){let c=text[i];if(c==='"'){if(quote&&text[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
 else if(!quote&&c===delimiter){line.push(cell);cell='';}
 else if(!quote&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;line.push(cell);if(line.some(x=>x.trim()))rows.push(line);line=[];cell='';}
 else cell+=c;}
 if(quote)throw Error('Unclosed CSV quote');line.push(cell);if(line.some(x=>x.trim()))rows.push(line);return rows;
}
const norm=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
const alias={
 date:['date','transactiondate','txndate','valuedate','postingdate','transactiondt'],
 name:['upiname','payeename','payee','name'],
    note:['transactionnote','note','paymentnote','remarks','purpose','paymentremarks'],
 category:['category'],
 review:['needsreview','reviewrequired'],
 narration:['narration','description','particulars','transactiondescription','details','transactiondetails','transactionremarks','transactionnarration'],
 debit:['debit','debitamount','withdrawal','withdrawalamount','dr','withdrawals','withdrawalamt','debitamountrs','withdrawalamtinr'],
 credit:['credit','creditamount','deposit','depositamount','cr','deposits','depositamt','creditamountrs','depositamtinr'],
 amount:['amount','transactionamount','amt','amountinr','amountpaise','transactionamountinr'],
 type:['type','direction','transactiontype','drcr','creditdebit','debitcredit','crdr']
};
// Bank layouts: "Transaction Date", "Description", "Amount", "Dr / Cr", "Balance", "Dr / Cr".
function bankColumns(row,ix){
 const h=row.map(x=>String(x).toLowerCase().replace(/\(.*?\)|[^a-z]/g,''));
 const find=(re,from=0)=>h.findIndex((x,i)=>i>=from&&re.test(x));
 const set=(k,i)=>{if(!(ix[k]>=0)&&i>=0)ix[k]=i;};
 set('date',find(/^(transaction|txn|tran|posting)date/));set('date',find(/^date|valuedate/));
 set('narration',find(/description|narration|particulars|remarks|details/));
 set('debit',find(/^(withdrawal|debit)(amount|amt|s)?$/));set('credit',find(/^(deposit|credit)(amount|amt|s)?$/));
 set('amount',find(/^(transaction|txn)?(amount|amt)(inr|rs)?$/));
 if(ix.amount>=0){const t=find(/^(drcr|crdr|debitcredit|creditdebit|type|transactiontype)$/,ix.amount+1);if(t>=0)ix.type=t;else set('type',find(/^(drcr|crdr|debitcredit|creditdebit|type)$/));}
}
function parseImport(text){
 if(typeof text!=='string'||text.length>5_000_000)throw Error('Statement exceeds 5 MB.');
 text=text.replace(/^\uFEFF/,'');
 let best=null;
 for(const sep of [',','\t',';','|']){
  let rows;try{rows=parseRows(text,sep)}catch{continue}
  for(let i=0;i<Math.min(100,rows.length);i++){
   const hs=rows[i].map(norm),ix={};for(const [k,vs] of Object.entries(alias))ix[k]=hs.findIndex(x=>vs.includes(x));
   bankColumns(rows[i],ix);
   if(ix.date>=0&&((ix.amount>=0&&hs.length>=2)||ix.debit>=0||ix.credit>=0)){best={rows:rows.slice(i+1),ix,hs};break;}
  }if(best)break;
 }
 if(!best)throw Error('No supported header found. Include Date and Amount + Type, or Debit/Credit. Optional Narration/Note.');
 const out=[];let rejected=0; const {rows,ix,hs}=best;
 for(const row of rows){
  const get=k=>ix[k]<0?'':String(row[ix[k]]??'').trim();
  let date=dateISO(get('date')),debit=amountPaise(get('debit')),credit=amountPaise(get('credit')),a=amountPaise(get('amount')),direction;
  if(!date){rejected++;continue;}
  if(ix.debit>=0||ix.credit>=0){
   if((get('debit')&&debit===null)||(get('credit')&&credit===null)||(debit&&credit)||debit<0||credit<0){rejected++;continue;}
   if(debit>0){a=debit;direction='expense';}else if(credit>0){a=credit;direction='income';}else{rejected++;continue;}
  }else{
   if(hs[ix.amount]==='amountpaise'){const v=Number(get('amount'));a=Number.isSafeInteger(v)?v:null;}
   const type=norm(get('type'));
   if(['credit','cr','income','deposit','received'].includes(type))direction='income';
   else if(['debit','dr','expense','withdrawal','paid'].includes(type))direction='expense';
   else if(!type&&a<0)direction='expense';else{rejected++;continue;}
   if(a===null||a===0||(a<0&&direction==='income')){rejected++;continue;}a=Math.abs(a);
  }
  if(!Number.isSafeInteger(a)||a<1||a>100000000000){rejected++;continue;}
  let note=cleanNote(get('note')||get('narration'),{explicit:!!get('note')});
  if(note.note===unknown&&get('name'))note=cleanNote('Payee '+get('name'),{explicit:true});
  const supplied=categories.find(c=>c.toLowerCase()===get('category').toLowerCase()&&c!=='Income');
  const category=direction==='income'?'Income':supplied|| (note.category==='Income'?'Other':note.category);
  const reviewed=!!supplied&&/^(false|0)$/i.test(get('review'));
  out.push({date,amountPaise:a,direction,category,note:note.note,needsReview:reviewed?false:note.needsReview||/^(true|1)$/i.test(get('review'))});
 }
 return {records:out,rejected};
}
function toCSV(records){
 return ['Date,Amount,Type,Note,Category,Needs Review',...records.map(t=>[t.date,(t.amountPaise/100).toFixed(2),t.direction,'"'+String(t.note).replace(/"/g,'""')+'"',t.category,Boolean(t.needsReview)].join(','))].join('\n');
}
root.HKPrivacy={parseImport,cleanNote,dateISO,amountPaise,toCSV,categories};
if(typeof module!=='undefined')module.exports=root.HKPrivacy;
})(typeof globalThis!=='undefined'?globalThis:window);
