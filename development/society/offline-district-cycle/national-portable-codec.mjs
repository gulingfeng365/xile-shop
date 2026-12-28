// Browser and export share one allowlist. No SQLite, account, authority,
// environment, signing material or unselected checkpoint fields on disk.
import {editionOf} from './national-editions.mjs';
import {lastCollection} from './national-evening.mjs';
import {check} from './national-roster.mjs';

const format='national-household-read-1';
function fields(d,b,version){
 const n=d.population,h=b.families.length-1,u=b.units,r=b.capacity;
 const a=[[Float64Array,h,'cash'],[Float64Array,u,'funds','careers'],
  [Uint32Array,u,'revenue','careers'],[Uint32Array,u,'payroll','careers'],
  [Uint32Array,r,'holders','careers'],[Uint32Array,u,'taxByUnit','receipts']];
 if(version>=6)a.push([Uint32Array,r,'relief','careers']);
 if(version>=17)a.push([Uint32Array,n-h,'openPockets','receipts'],[Uint32Array,n-h,'pockets','receipts']);
 if(version>=8)a.push([Int32Array,h,'joint','receipts']);
 if(version>=13)a.push([Uint16Array,h,'orders','receipts']);
 if(version>=15)a.push([Uint16Array,h,'insurance','receipts'],[Uint16Array,h,'periodIncome','receipts']);
 const channels=version>=13?[[Uint8Array,n,'plates','receipts'],[Uint8Array,h,'aid','receipts']]:[];
 return [...a,[Uint16Array,h,'benefits','receipts'],[Uint8Array,n,'flags'],[Uint8Array,n,'pressure'],
  [Uint8Array,n,'events'],[Uint8Array,n,'experience','careers'],[Uint8Array,h,'pantry'],
  [Uint8Array,h,'packs','receipts'],[Uint8Array,h,'spent','receipts'],[Int8Array,h,'shared','receipts'],...channels];
}
function edition(policy){
 const v=editionOf(policy);
 check(v>=5,'unsupported-export-edition');
 return v;
}
export function encodeDistrict(d,b,state,legacyRoles){
 const {policy,day,places}=state.report;
 check(day===state.day&&places.length===d.places.length&&d.district===state.report.district,'portable-source');
 const rides=places.map(p=>p.rides??null);
 const lastPickups=edition(policy)>=12?places.map(lastCollection):undefined;
 // Keep shift membership for household queries, never export the
 // private pairing between a courier and a customer's household.
 const dispatch=edition(policy)>=14?places.map(p=>({mealVisits:p.mealVisits,
  courierSlots:p.dispatch.map(batch=>batch.filter((_,i)=>i%2===0))})):undefined;
 const header=new TextEncoder().encode(JSON.stringify({format,d,policy,day,legacyRoles,rides,lastPickups,
  dispatch,incomeDays:state.report.incomeDays}));
 const parts=fields(d,b,edition(policy)).map(([Type,n,k,scope])=>{
  const col=(scope?state[scope]:state)[k];
  check(col instanceof Type&&col.length===n,'portable-column');
  return new Uint8Array(col.buffer,col.byteOffset,col.byteLength);
 });
 let offset=Math.ceil((4+header.length)/8)*8;
 const out=new Uint8Array(parts.reduce((len,p)=>len+p.byteLength,offset));
 new DataView(out.buffer).setUint32(0,header.length,true);
 out.set(header,4);
 for(const p of parts){out.set(p,offset);offset+=p.byteLength}
 return out;
}
export function decodeDistrict(buffer,index,day,makeBook){
 check(new Uint8Array(new Uint16Array([1]).buffer)[0]===1,'unsupported-byte-order');
 const len=new DataView(buffer).getUint32(0,true);
 check(len>0&&len+4<buffer.byteLength,'invalid-portable-header');
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(buffer,4,len)));
 const {d,policy,legacyRoles,rides,lastPickups,dispatch,incomeDays}=data;
 check(data.format===format&&data.day===day&&d.district===index.district&&d.city===index.city&&
  d.population===index.population&&typeof legacyRoles==='boolean'&&Array.isArray(rides)&&
  d.places.length===rides.length,'wrong-portable-district');
 const version=edition(policy);
 const b=makeBook(d,{legacyRoles});
 if(version>=12)check(Array.isArray(lastPickups)&&lastPickups.length===rides.length&&
  lastPickups.every(n=>Number.isInteger(n)&&(n===0||n>=1140&&n<=1440)),'invalid-portable-collections');
 if(version>=14)check(Array.isArray(dispatch)&&dispatch.length===rides.length&&dispatch.every((p,k)=>{
  const base=b.places[k],end=b.families[base.end];
  return Array.isArray(p?.mealVisits)&&p.mealVisits.length===2&&Array.isArray(p.courierSlots)&&p.courierSlots.length===4&&
   p.courierSlots.every(w=>Array.isArray(w)&&w.every(i=>Number.isSafeInteger(i)&&i>=base.first&&i<end));
 }),'invalid-portable-meals');
 if(version>=15)check(Number.isSafeInteger(incomeDays)&&incomeDays>=1&&incomeDays<=(day-1)%30+1,'portable-period');
 const state={day,careers:{},receipts:{},report:{policy,incomeDays,places:rides.map((row,k)=>({
  rides:row,lastPickup:lastPickups?.[k],mealVisits:dispatch?.[k]?.mealVisits,courierSlots:dispatch?.[k]?.courierSlots}))}};
 let offset=Math.ceil((4+len)/8)*8;
 for(const [Type,n,k,scope] of fields(d,b,version)){
  const column=new Type(buffer,offset,n);
  (scope?state[scope]:state)[k]=column;
  offset+=column.byteLength;
 }
 check(offset===buffer.byteLength,'portable-size');
 return {d,book:b,state};
}
