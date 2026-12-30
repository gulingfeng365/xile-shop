// A reload may retain the user's selected destination in the same tab.
// This is an untrusted navigation hint, never a journey or authority.
const key='xl-map-native-continuation-v1',maxRideAge=24*60*60*1000;
const bounded=(q,n=256)=>typeof q==='string'&&q.length>0&&q.length<=n;
export function nativeDestination(q){
  if(!q||!bounded(q.name,120)||![q.x,q.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1e9))return null;
  return {name:q.name,x:q.x,y:q.y};
}
function valid(q){
  return q?.version===1&&/^[a-f0-9]{64}$/.test(q.scope)&&/^[a-f0-9]{64}$/.test(q.pin)&&
    ['bus','tram'].includes(q.mode)&&['siteId','service','from','to','runId','receiptId'].every(k=>bounded(q[k]))&&
    q.from!==q.to&&Number.isSafeInteger(q.boardSeq)&&q.boardSeq>=1&&
    Number.isSafeInteger(q.boardedMs)&&q.boardedMs>=0&&nativeDestination(q.destination);
}
export function matchesNativeResume(q,r,session){
  const leg=r?.model?.leg,v=r?.model?.visit,t=r?.receipt;
  return !!(valid(q)&&r?.ok&&r.pose&&q.scope===session.scope&&q.pin===session.pin?.manifestDigest&&
    Number.isSafeInteger(r.seq)&&r.seq>=q.boardSeq&&r.seq<=q.boardSeq+2&&
    t?.id===q.receiptId&&t.runId===q.runId&&v?.runId===q.runId&&v.boardedMs===q.boardedMs&&
    Number.isSafeInteger(r.nowMs)&&r.nowMs>=q.boardedMs&&r.nowMs-q.boardedMs<=maxRideAge&&
    leg?.siteId===q.siteId&&['mode','service','from','to'].every(k=>leg[k]===q[k]&&t[k]===q[k]));
}
export function nativeResumeStorage(source){
  const clear=()=>{try{source()?.removeItem(key)}catch{}};
  function load(){
    try{const raw=source()?.getItem(key);if(!raw)return null;
      if(raw.length>4096){clear();return null}
      const q=JSON.parse(raw);if(valid(q))return q;clear();
    }catch{clear()}
    return null;
  }
  function save(q,r,session){
    const data={version:1,scope:q.scope,pin:q.pin,siteId:q.siteId,mode:q.intent.mode,service:q.service,
      from:q.intent.from,to:q.intent.to,runId:r.receipt?.runId,receiptId:r.receipt?.id,
      boardSeq:r.seq,boardedMs:r.model?.visit?.boardedMs,destination:nativeDestination(q.destination)};
    clear();if(!matchesNativeResume(data,r,session))return false;
    try{const storage=source();if(!storage)return false;storage.setItem(key,JSON.stringify(data));return true}catch{return false}
  }
  return {load,save,clear};
}
