// Selective original checkpoint decode for mobility only. Exact original
// source and column schema, no substitute state, no original writes.
import {checkpointLimit,parseBytes} from './world63-national-life-checkpoint.mjs';
import {columns} from './offline-district-cycle/national-columns.mjs';
import {child} from './offline-district-cycle/national-roster.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';
const check=(q,why)=>{if(!q)throw Error(why)};
export async function unpackMobilityLifeDay(bytes,scope,row,range=null,{batch=false}={}){
 if(range)check([range.fromHome,range.toHome,range.fromPerson,range.toPerson].every(Number.isSafeInteger)&&range.fromHome>=0&&range.toHome>range.fromHome&&range.toHome<=row.households&&range.toHome-range.fromHome<=(batch?262144:32768)&&range.fromPerson>=0&&range.toPerson>range.fromPerson&&range.toPerson<=row.population&&range.toPerson-range.fromPerson<=(batch?1048576:131072),'invalid-mobility-range');
 check(bytes instanceof Uint8Array&&bytes.length>=18&&bytes[0]===31&&bytes[1]===139,'invalid-life-state');
 const size=new DataView(bytes.buffer,bytes.byteOffset,bytes.length).getUint32(bytes.length-4,true),max=checkpointLimit(row);
 check(size>max-4*1024*1024&&size<=max,'bad-life-size');
 let sourceOffset=0;
 const reader=new ReadableStream({pull(controller){if(sourceOffset===bytes.length){controller.close();return}
  const chunk=bytes.slice(sourceOffset,sourceOffset+65536);sourceOffset+=chunk.length;controller.enqueue(chunk)
 }}).pipeThrough(new DecompressionStream('gzip')).getReader();
 const first=new Uint8Array(4);let seen=0,header=null,n=null,start=null,fields=null,columnIndex=0,columnOffset=0,state=null;
 function begin(){
  const {scope:s,report:r,audit}=parseBytes(header);
  check(s.root===scope.root&&s.day===scope.day&&s.plan===scope.plan&&s.district===row.district&&s.source===row.digest&&
   r.district===row.district&&r.city===row.city&&r.day===s.day&&r.population===row.population&&r.supplyDigest===s.plan&&
   r.households===row.households&&r.jobs===row.jobs&&r.units===row.units&&r.places.length===row.settlements&&
   r.employed===row.employed&&audit.verifiedBefore&&audit.verifiedReturnOrder&&audit.district===r.district&&audit.day===r.day&&
   audit.counts.people===r.population&&audit.counts.households===r.households&&audit.counts.employed===r.employedNow,'mixed-life-scope');
  check(r.policy===policy&&new Uint8Array(new Uint16Array([1]).buffer)[0]===1,'checkpoint-version');
  const specs=[[Float64Array,r.households,'cash','self'],...columns(r),[Uint8Array,r.population,'flags','self'],[Uint8Array,r.population,'pressure','self']];
  state={day:r.day,report:r,receipts:{},...(range?{range:{...range,minorPrefix:0}}:{})};let found=0;
  fields=specs.map(([Type,len,k,owner='careers'])=>{
   let target=null,copyStart=0,copyEnd=0,countMinorPrefix=false;
   if(owner==='self'&&(k==='cash'||k==='flags')||owner==='receipts'&&k==='periodIncome'){
    const local=range?(k==='flags'?[range.fromPerson,range.toPerson]:[range.fromHome,range.toHome]):[0,len];
    const a=new Type(local[1]-local[0]);(owner==='self'?state:state.receipts)[k]=a;target=new Uint8Array(a.buffer);found++;
    copyStart=Type.BYTES_PER_ELEMENT*local[0];copyEnd=Type.BYTES_PER_ELEMENT*local[1];countMinorPrefix=Boolean(range&&k==='flags');
   }
   return {size:Type.BYTES_PER_ELEMENT*len,target,copyStart,copyEnd,countMinorPrefix};
  });
  check(found===3&&start+fields.reduce((a,b)=>a+b.size,0)===size,'unexpected-life-column');header=null;
 }
 try{
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   check(seen+value.byteLength<=size,'oversized-life-frame');
   let at=0;
   while(at<value.byteLength){
    if(seen<4){
     const take=Math.min(4-seen,value.byteLength-at);first.set(value.subarray(at,at+take),seen);seen+=take;at+=take;
     if(seen===4){n=new DataView(first.buffer).getUint32(0,true);check(n>0&&n+4<=4*1024*1024&&n<size-4,'bad-life-header');start=Math.ceil((n+4)/8)*8;header=new Uint8Array(n)}
    }else if(seen<4+n){
     const take=Math.min(4+n-seen,value.byteLength-at);header.set(value.subarray(at,at+take),seen-4);seen+=take;at+=take;
     if(seen===4+n)begin();
    }else if(seen<start){const take=Math.min(start-seen,value.byteLength-at);seen+=take;at+=take}
    else{
     while(columnIndex<fields.length&&columnOffset===fields[columnIndex].size){columnIndex++;columnOffset=0}
     check(columnIndex<fields.length,'unexpected-life-column');const f=fields[columnIndex],take=Math.min(f.size-columnOffset,value.byteLength-at);
     if(f.target){const lo=Math.max(columnOffset,f.copyStart),hi=Math.min(columnOffset+take,f.copyEnd);
      if(hi>lo)f.target.set(value.subarray(at+lo-columnOffset,at+hi-columnOffset),lo-f.copyStart);
      if(f.countMinorPrefix){const end=Math.min(columnOffset+take,f.copyStart);for(let j=columnOffset;j<end;j++)state.range.minorPrefix+=Number((value[at+j-columnOffset]&child)!==0)}
     }
     columnOffset+=take;seen+=take;at+=take;
    }
   }
  }
 }finally{await reader.cancel().catch(()=>{})}
 check(seen===size&&state,'truncated-life-frame');return state
}
