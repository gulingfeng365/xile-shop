// Browser and export share one allowlist. No SQLite, account, authority,
// environment, signing material or unselected checkpoint fields on disk.
import {editionOf} from './national-editions.mjs';
import {check} from './national-roster.mjs';

const format='national-household-read-1';
function fields(d,b,version){
 const n=d.population,h=b.families.length-1,u=b.units,r=b.capacity;
 const a=[[Float64Array,h,'cash'],[Float64Array,u,'funds','careers'],
  [Uint32Array,u,'revenue','careers'],[Uint32Array,u,'payroll','careers'],
  [Uint32Array,r,'holders','careers'],[Uint32Array,u,'taxByUnit','receipts']];
 if(version>=6)a.push([Uint32Array,r,'relief','careers']);
 if(version>=8)a.push([Int32Array,h,'joint','receipts']);
 return [...a,[Uint16Array,h,'benefits','receipts'],[Uint8Array,n,'flags'],[Uint8Array,n,'pressure'],
  [Uint8Array,n,'events'],[Uint8Array,n,'experience','careers'],[Uint8Array,h,'pantry'],
  [Uint8Array,h,'packs','receipts'],[Uint8Array,h,'spent','receipts'],[Int8Array,h,'shared','receipts']];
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
 const header=new TextEncoder().encode(JSON.stringify({format,d,policy,day,legacyRoles,rides}));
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
 const {d,policy,legacyRoles,rides}=data;
 check(data.format===format&&data.day===day&&d.district===index.district&&d.city===index.city&&
  d.population===index.population&&typeof legacyRoles==='boolean'&&Array.isArray(rides)&&
  d.places.length===rides.length,'wrong-portable-district');
 const version=edition(policy);
 const b=makeBook(d,{legacyRoles});
 const state={day,careers:{},receipts:{},report:{places:rides.map(row=>({rides:row}))}};
 let offset=Math.ceil((4+len)/8)*8;
 for(const [Type,n,k,scope] of fields(d,b,version)){
  const column=new Type(buffer,offset,n);
  (scope?state[scope]:state)[k]=column;
  offset+=column.byteLength;
 }
 check(offset===buffer.byteLength,'portable-size');
 return {d,book:b,state};
}
