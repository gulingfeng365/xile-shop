import {apricot6ColdResume} from './city2d-apricot6-cold-resume.js';

export const formalRoleReadPath='/api/world/world63/society';
const selectRole=value=>{
 if(value?.readOnly!==true||value.preview!==false||value.admission!=null)return null;
 const {visualReturnScope:scope,me}=value;
 if(typeof scope!=='string'||!/^[a-f0-9]{64}$/.test(scope)||
    typeof me?.cid!=='string'||!/^[a-z0-9:_-]{1,120}$/i.test(me.cid)||
    !Number.isSafeInteger(me.generation)||me.generation<=0)return null;
 return Object.freeze({scope,cid:me.cid,generation:me.generation});
};

// Every accepted response must carry the marker recomputed for that exact GET.
// Keep it only in memory; it is neither a bearer credential nor seat proof.
const bound=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function wireApricot6ColdResume({storage,fetchImpl,canApply}={}){
 if(typeof fetchImpl!=='function'||typeof storage!=='function')throw TypeError('Missing same-origin adapter');
 let requestSequence=0,busy=false,cancelled=false,snapshot=null;
 const pending=()=>({status:'pending'});
 function readContext(){
  if(cancelled||!snapshot)return pending();
  if(snapshot.status!=='verified')return snapshot;
  let usable=false;
  try{usable=canApply?.()===true}catch{/* No physical view confirmation. */}
  return {...snapshot,canApply:usable};
 }
 async function refreshContext(){
  if(cancelled)return pending();
  const token=++requestSequence;
  let value=null,seatSessionBinding=null,terminal=false;
  try{
   const r=await fetchImpl(formalRoleReadPath,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'X-Xile-Map-Mode':'national-63'}});
   if(r.status===401)terminal=true;
   else if(r.status===200&&!r.redirected){
    const body=await r.json();
    if(body?.readOnly===true&&body.preview===false){
     value=selectRole(body);terminal=!value;
     if(bound(body.seatSessionBinding))seatSessionBinding=body.seatSessionBinding;
    }
   }
  }catch{/* A transient read is not an authenticated denial. */}
  if(cancelled||token!==requestSequence)return pending();
  snapshot=value&&seatSessionBinding?{status:'verified',identity:value,seatSessionBinding}:
    {status:terminal?'denied':'pending'};
  return readContext();
 }
 const cold=apricot6ColdResume({storage,readContext,refreshContext,fetchImpl});
 let finished=false;
 async function check(existingOnly=false){
  if(cancelled||!existingOnly&&finished)return Object.freeze({status:'none',attachment:null});
  if(busy)return Object.freeze({status:'pending',attachment:null});
  busy=true;
  try{
   await refreshContext();
   if(cancelled)return Object.freeze({status:'superseded',attachment:null});
   const result=await (existingOnly?cold.refreshExit():cold.check());
   if(['confirmed','none','rejected'].includes(result.status))finished=true;
   return result;
  }finally{busy=false}
 }
 function cancel(){cancelled=true;snapshot=null;requestSequence++;cold.cancel()}
 return Object.freeze({check:()=>check(),refreshExit:()=>check(true),cancel,rememberConfirmedSeat:cold.rememberConfirmedSeat});
}
