// G10 display-only identity/shape gate. No authority, new references, writes or actions.
export const _xileG10PoliceProjectionV2=(()=>{
 const limit=128,knownRole=new Set(['patrol','armed','tactical']),knownInjury=new Set(['minor','major','requires-care']);
 const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const actorKey=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
 const slotKey=x=>x===null||Number.isSafeInteger(x)&&x>=0&&x<limit;
 const expected=(owner,slot)=>actorKey(owner)&&slotKey(slot)?slot===null?'police-lead-'+owner:'police-'+owner+'-'+slot:null;
 const same=(id,owner,slot)=>typeof id==='string'&&id===expected(owner,slot);
 const pose=raw=>record(raw)&&Number.isFinite(raw.x)&&Number.isFinite(raw.y);
 const room=x=>typeof x==='string'&&x.length>0&&x.length<=160&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
 const list=raw=>Array.isArray(raw)&&raw.length<=limit?raw:[];
 function reference(raw,owner,slot,leadId){
  if(!pose(raw))return null;
  if(slot===null){
   // A present outer lead reference must bind to this real owner as well.
   const outerAbsent=leadId==null||leadId==='';
   if(!outerAbsent&&!same(leadId,owner,null))return null;
   const rawAbsent=raw.id==null||raw.id==='';
   const id=rawAbsent?leadId:raw.id;
   return same(id,owner,null)?id:null;
  }
  return same(raw.id,owner,slot)?raw.id:null;
 }
 const bounded=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi?n:null;
 function meters(v){
  if(!record(v))return null;
  const shield=bounded(v.shield,0,140),max=bounded(v.shieldMax,0,140);
  return {health:bounded(v.health,0,100),shield:shield!==null&&max!==null&&shield<=max?shield:null,shieldMax:max,
   injury:knownInjury.has(v.injury)?v.injury:null,down:v.down===true,recoverAt:bounded(v.recoverAt,0,Number.MAX_SAFE_INTEGER),
   recoverRealMs:bounded(v.recoverRealMs,0,Number.MAX_SAFE_INTEGER)};
 }
 function publicUnit(raw,owner,slot,caseFile,stars,summary){
  const ref=reference(raw,owner,slot,caseFile?.leadId);
  if(!ref||!room(caseFile?.room))return null;
  try{
   const vitals=meters(summary(raw));if(!vitals)return null;
   const role=knownRole.has(raw.role)?raw.role:slot===null?'patrol':stars>=3?'tactical':raw.armed?'armed':'patrol';
   return {...vitals,id:ref,x:raw.x,y:raw.y,armed:!!raw.armed,room:caseFile.room,siren:true,...(slot===null?{lead:true}:{}),level:stars,role};
  }catch{return null}
 }
 return Object.freeze({same,reference,pose,room,list,publicUnit});
})();
