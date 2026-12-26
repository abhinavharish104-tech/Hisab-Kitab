/* Validated, dependency-free inline chart renderer. Monetary values are integer paise. */
(function(root){
"use strict";
const PALETTE=["#22d3ee","#a78bfa","#34d399","#fbbf24","#60a5fa","#f472b6","#fb7185","#94a3b8"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const value=(n,u)=>u==="count"?String(n):"₹"+(n/100).toLocaleString("en-IN",{maximumFractionDigits:2,minimumFractionDigits:2});
function chart(c){
 if(!c||!["bar","line","pie"].includes(c.type)||!["paise","count"].includes(c.unit)||!Array.isArray(c.labels)||!Array.isArray(c.values)||c.labels.length!==c.values.length||!c.values.length||c.values.length>50||c.values.some(v=>!Number.isSafeInteger(v)))return "";
 const labels=c.labels.map(x=>String(x).slice(0,120)), vals=c.values, kind=c.type;
 if(kind==="pie"&&vals.every(x=>x>=0)&&vals.reduce((a,b)=>a+b,0)>0){
  let offset=0,total=vals.reduce((a,b)=>a+b,0),circ=2*Math.PI*65;
  const rings=vals.map((n,i)=>{let length=n/total*circ;let a='<circle cx="88" cy="88" r="65" fill="none" stroke="'+PALETTE[i%PALETTE.length]+'" stroke-width="28" stroke-dasharray="'+length.toFixed(4)+' '+(circ-length).toFixed(4)+'" stroke-dashoffset="'+(-offset).toFixed(4)+'" transform="rotate(-90 88 88)"><title>'+esc(labels[i]+" "+value(n,c.unit))+'</title></circle>';offset+=length;return a;}).join("");
  return '<div class="chat-chart pie-layout"><svg viewBox="0 0 176 176" role="img" aria-label="Pie chart">'+rings+'<text x="88" y="85" text-anchor="middle" fill="currentColor" font-size="10">Total</text><text x="88" y="99" text-anchor="middle" fill="currentColor" font-size="11" font-weight="bold">'+esc(value(total,c.unit))+'</text></svg><div class="chart-legend">'+labels.map((l,i)=>'<div><i style="background:'+PALETTE[i%PALETTE.length]+'"></i><span>'+esc(l)+'</span><b>'+esc(value(vals[i],c.unit))+'</b></div>').join("")+'</div></div>';
 }
 const width=620,height=240,left=72,right=15,top=15,bottom=41,plotW=width-left-right,plotH=height-top-bottom;
 const min=Math.min(0,...vals),max=Math.max(0,...vals),range=max-min||1;
 const y=n=>top+(max-n)/range*plotH,zero=y(0),slot=plotW/vals.length,cx=i=>left+slot*(i+.5);
 let grid="";
 for(let i=0;i<=4;i++){const n=Math.round(min+range*i/4),yy=y(n);grid+='<line x1="'+left+'" x2="'+(width-right)+'" y1="'+yy+'" y2="'+yy+'" stroke="currentColor" opacity=".12"/><text x="'+(left-6)+'" y="'+(yy+4)+'" font-size="10" fill="currentColor" text-anchor="end">'+esc(value(n,c.unit))+'</text>'}
 const step=Math.max(1,Math.ceil(vals.length/8)),ticks=labels.map((label,i)=>i%step===0?'<text x="'+cx(i)+'" y="'+(height-13)+'" fill="currentColor" text-anchor="middle" font-size="10">'+esc(label.length>12?label.slice(0,11)+"…":label)+'</text>':"").join("");
 let marks;
 if(kind==="line"){
  const coords=vals.map((n,i)=>cx(i)+","+y(n)).join(" ");
  marks='<polyline points="'+coords+'" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linejoin="round"/>'+vals.map((n,i)=>'<circle cx="'+cx(i)+'" cy="'+y(n)+'" r="4" fill="#22d3ee"><title>'+esc(labels[i]+" "+value(n,c.unit))+'</title></circle>').join("");
 }else{
  marks=vals.map((n,i)=>'<rect x="'+(cx(i)-slot*.3)+'" y="'+Math.min(zero,y(n))+'" width="'+slot*.6+'" height="'+Math.max(.8,Math.abs(zero-y(n)))+'" rx="3" fill="'+(n<0?"#fb7185":PALETTE[i%PALETTE.length])+'"><title>'+esc(labels[i]+" "+value(n,c.unit))+'</title></rect>').join("");
 }
 return '<div class="chat-chart"><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+esc(kind==="line"?"Line chart":"Bar chart")+'">'+grid+'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+zero+'" y2="'+zero+'" stroke="currentColor" opacity=".4"/>'+marks+ticks+'</svg></div>';
}
function renderResults(results,index){
 if(!Array.isArray(results))return "";
 return results.slice(0,4).map(r=>{
  const lines=Array.isArray(r.lines)?r.lines.map(l=>'<p>'+esc(l)+'</p>').join(""):"";
  const rows=Array.isArray(r.table)?r.table.filter(t=>Number.isSafeInteger(t.value)&&["paise","count"].includes(t.unit)).slice(0,50):[];
  const table=rows.length?'<details class="chat-table" '+(!r.chart?"open":"")+'><summary>View data ('+rows.length+' rows)</summary><div class="table-wrap"><table><thead><tr><th>Group / record</th><th>Value</th></tr></thead><tbody>'+rows.map(t=>'<tr><td>'+esc(t.label)+'</td><td>'+esc(value(t.value,t.unit))+'</td></tr>').join("")+'</tbody></table></div></details>':"";
  const ics=r.reminders?.length?'<button class="btn small primary" data-action="ics" data-items="'+esc(JSON.stringify(r.reminders))+'">Approve and add to calendar</button>':"";
  return '<section class="chat-result"><h3>'+esc(r.title)+'</h3>'+lines+chart(r.chart)+table+ics+(r.proposalQueued?'<div class="notice">Pending approval in HITL & Audit. No data has changed.</div><button class="btn small primary" data-page="approvals">Review proposal</button>':"")+'</section>';
 }).join("")+(results.length?'<button class="btn small" data-action="chat-export" data-index="'+index+'">Export verified report</button>':"");
}
function sameRecord(t,e){return !!t&&t.date===e.date&&t.amountPaise===e.amountPaise&&t.direction===e.direction&&t.category===e.category&&t.note===e.note}
root.HKCopilot={chart,renderResults,sameRecord};
if(typeof module!=="undefined")module.exports=root.HKCopilot;
})(typeof globalThis!=="undefined"?globalThis:window);

