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

// The R134 role reader supplies the life identity, not the browser's login
// epoch. Mount only with a real same-origin auth lifecycle source: the read
// must advance on every session transition, including A -> B -> A. Never
// substitute worldVersion, a time, a local counter of successful GETs, or 0.
export function wireApricot6ColdResume({storage,fetchImpl,readSessionRevision,canApply}={}){
 if(typeof fetchImpl!=='function'||typeof storage!=='function')throw TypeError('Missing same-origin adapter');
 let high=-1,revisionBroken=false,requestSequence=0,busy=false,cancelled=false,snapshot=null;
 const pending=()=>({status:'pending'});
 function sessionRevision(){
  if(revisionBroken)return null;
  let current;
  try{current=readSessionRevision?.()}catch{/* Treat unreadable session authority as absent. */}
  if(!Number.isSafeInteger(current)||current<0){
   if(high>=0)revisionBroken=true;
   snapshot=null;return null
  }
  if(current<high){revisionBroken=true;snapshot=null;return null}
  if(current>high){high=current;snapshot=null}
  return current;
 }
 function readContext(){
  const rev=sessionRevision();
  if(cancelled||rev===null||snapshot?.sessionRevision!==rev)return pending();
  if(snapshot.status!=='verified')return snapshot;
  let usable=false;
  try{usable=canApply?.()===true}catch{/* No physical view confirmation. */}
  return {...snapshot,canApply:usable};
 }
 async function refreshContext(){
  const rev=sessionRevision();
  if(cancelled||rev===null)return pending();
  const token=++requestSequence;
  let value=null,terminal=false;
  try{
   const r=await fetchImpl(formalRoleReadPath,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'X-Xile-Map-Mode':'national-63'}});
   if(r.status===401)terminal=true;
   else if(r.status===200&&!r.redirected){
    const body=await r.json();
    if(body?.readOnly===true&&body.preview===false){
     value=selectRole(body);terminal=!value;
    }
   }
  }catch{/* A transient read is not an authenticated denial. */}
  if(cancelled||token!==requestSequence||sessionRevision()!==rev)return pending();
  snapshot=value?{status:'verified',identity:value,sessionRevision:rev}:
    {status:terminal?'denied':'pending',sessionRevision:rev};
  return readContext();
 }
 const cold=apricot6ColdResume({storage,readContext,refreshContext,fetchImpl});
 let finished=false;
 async function check(){
  if(cancelled||finished)return Object.freeze({status:'none',attachment:null});
  if(busy)return Object.freeze({status:'pending',attachment:null});
  busy=true;
  try{
   await refreshContext();
   if(cancelled)return Object.freeze({status:'superseded',attachment:null});
   const result=await cold.check();
   if(['confirmed','none','rejected'].includes(result.status))finished=true;
   return result;
  }finally{busy=false}
 }
 function cancel(){cancelled=true;snapshot=null;requestSequence++;cold.cancel()}
 return Object.freeze({check,cancel,rememberConfirmedSeat:cold.rememberConfirmedSeat});
}
