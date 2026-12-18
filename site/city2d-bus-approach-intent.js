// Draft-only cold reentry of an initial bus walk. Not a route, reservation,
// payment approval, boarding credential or authority to change a role's position.
const validScope=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const validKey=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=160;
const finitePoint=xy=>Array.isArray(xy)&&xy.length===2&&xy.every(n=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER);
const supported=new Set(['公交','地铁','渡轮']);
function modesOf(values){
 if(!Array.isArray(values)||values.length<1||values.length>supported.size||
    !values.every(mode=>supported.has(mode))||!values.includes('公交'))return null;
 return [...new Set(values)];
}
const currentStreet=c=>validScope(c?.scope)&&c.safeStreet===true&&c.hidden===false&&
 c.hasJourney===false&&c.paymentPending===false&&Number.isSafeInteger(c.revision)&&c.revision>=0&&finitePoint(c.feet);
const sameStreet=(a,b)=>currentStreet(a)&&currentStreet(b)&&a.scope===b.scope&&a.revision===b.revision&&a.feet[0]===b.feet[0]&&a.feet[1]===b.feet[1];

export function busApproachDraftStorage({storage,now=()=>Date.now(),ttlMs=15*60*1000}){
 const key='xile.world63.initial-bus-intent.v1';
 function clear(){
  try{storage().removeItem(key)}catch{/* Storage may not be available. */}
 }
 return {
  clear,
  save(scope,selection,state){
   clear();
   const modes=modesOf(selection?.modes);
   if(!validScope(scope)||!validKey(selection?.destinationId)||!modes||
      state?.phase!=='approach'||state.boardingIndex!==0||state.paymentPending!==false)return false;
   try{
    storage().setItem(key,JSON.stringify({version:1,scope,timestamp:now(),destinationId:selection.destinationId,modes}));
    return true
   }catch{return false}
  },
  take(scope){
   try{
    const s=storage(),raw=s.getItem(key);s.removeItem(key);
    if(!raw||!validScope(scope))return null;
    const row=JSON.parse(raw),elapsed=now()-row?.timestamp,modes=modesOf(row?.modes);
    if(row?.version!==1||row.scope!==scope||!validKey(row.destinationId)||!modes||
       !Number.isFinite(row.timestamp)||!Number.isFinite(ttlMs)||!(elapsed>=0&&elapsed<=ttlMs))return null;
    return {destinationId:row.destinationId,modes}
   }catch{return null}
  }
 }
}

// resolveDestination must rebind an existing selectable destination. This module
// has no fallback to cached coordinates, any default origin, or an old route.
// Context revision must advance on identity/session/scene changes and modal close.
export async function prepareBusApproachPreview({drafts,readContext,resolveDestination}){
 const c=readContext();
 if(!currentStreet(c))return null;
 const origin={...c,feet:[...c.feet]};
 const draft=drafts.take(origin.scope);
 if(!draft)return null;
 try{
  const dest=await resolveDestination(draft.destinationId);
  const stillCurrent=()=>sameStreet(origin,readContext());
  if(!stillCurrent()||dest?.id!==draft.destinationId||!validKey(dest.name)||!finitePoint(dest.point))return null;
  return Object.freeze({
   destination:Object.freeze({id:dest.id,name:dest.name,point:Object.freeze([...dest.point])}),
   modes:Object.freeze([...draft.modes]),origin:Object.freeze([...origin.feet]),stillCurrent
  })
 }catch{return null}
}

// Read-only UI decision. “walk-only” can only be an explicit fresh offer; no
// result from this API confirms a route or authorizes access to any fare flow.
export function busApproachPreviewNotice(preview,plan,{pending=false}={}){
 if(!preview?.stillCurrent())return {kind:'stale',text:'当前位置或角色已变化，请重新查找路线。'};
 if(pending)return {kind:'pending',text:'正在从当前位置核对在营站点和线路。'};
 if(plan?.kind==='walk')return {kind:'walk-only',text:'当前只核对到全程步行路线。若要步行，请另行确认。'};
 if(plan?.kind==='bus'||plan?.kind==='bus-partial')
  return {kind:'bus-offer',text:'已从当前位置重新规划。请核对新方案并确认；不会沿用原班次或确认。'};
 return {kind:'unavailable',text:'未核对到可用公交路线，请重新选择方式。'};
}
