// Binary district checkpoint used by the Worker. The SQLite runner has
// the same column definitions. Everything here is synthetic world state.
import {columns} from './offline-district-cycle/national-columns.mjs';
import {check} from './offline-district-cycle/national-roster.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';

export const textBytes=x=>new TextEncoder().encode(JSON.stringify(x));
export const parseBytes=b=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b));
export async function fingerprint(bytes){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
}

function fields(report){
 check(report.policy===policy&&new Uint8Array(new Uint16Array([1]).buffer)[0]===1,'checkpoint-version');
 const {households:h,population:n}=report;
 return [[Float64Array,h,'cash','self'],...columns(report),[Uint8Array,n,'flags','self'],[Uint8Array,n,'pressure','self']];
}

// Include the actual number of residents, jobs and homes. The largest
// capital district alone contains over 2.3 million residents.
export function checkpointLimit(row){
 const headerLimit=4*1024*1024;
 if(!row)return headerLimit;
 return fields({...row,policy}).reduce((n,[Type,count])=>n+Type.BYTES_PER_ELEMENT*count,headerLimit);
}

export function packLifeDay(state,scope){
 const {report,audit}=state;
 check(audit?.verifiedBefore&&audit.verifiedReturnOrder&&audit.day===report.day&&audit.district===report.district,
  'uncleared-district');
 const header=textBytes({scope,report,audit}),start=Math.ceil((4+header.byteLength)/8)*8;
 const views=fields(report).map(([Type,n,k,owner='careers'])=>{
  const column=(owner==='self'?state:state[owner])[k];
  check(column instanceof Type&&column.length===n,'life-column');
  return new Uint8Array(column.buffer,column.byteOffset,column.byteLength);
 });
 const data=new Uint8Array(views.reduce((len,col)=>len+col.byteLength,start));
 new DataView(data.buffer).setUint32(0,header.byteLength,true);
 data.set(header,4);
 let pos=start;
 for(const col of views){data.set(col,pos);pos+=col.byteLength}
 return data;
}

export function unpackLifeDay(data,scope,row){
 check(data instanceof Uint8Array&&data.byteOffset===0&&data.byteLength>4,'invalid-life-state');
 const n=new DataView(data.buffer).getUint32(0,true);
 check(n>0&&n<data.byteLength-4,'bad-life-header');
 const {scope:s,report:r,audit}=parseBytes(data.subarray(4,4+n));
 check(s.root===scope.root&&s.day===scope.day&&s.plan===scope.plan&&s.district===row.district&&s.source===row.digest&&
  r.district===row.district&&r.city===row.city&&r.day===s.day&&r.population===row.population&&r.supplyDigest===s.plan&&
  r.households===row.households&&r.jobs===row.jobs&&r.units===row.units&&r.places.length===row.settlements&&
  r.employed===row.employed&&audit.verifiedBefore&&audit.verifiedReturnOrder&&audit.district===r.district&&audit.day===r.day&&
  audit.counts.people===r.population&&audit.counts.households===r.households&&audit.counts.employed===r.employedNow,
  'mixed-life-scope');
 const state={day:r.day,report:r,audit,careers:{},receipts:{}};
 let offset=Math.ceil((n+4)/8)*8;
 for(const [Type,count,key,owner='careers'] of fields(r)){
  const view=new Type(data.buffer,offset,count);
  (owner==='self'?state:state[owner])[key]=view;
  offset+=view.byteLength;
 }
 check(offset===data.byteLength,'unexpected-life-column');
 return state;
}
