// Read the official character's own saved game receipt, never the nearby
// reports feed or the browser's contact/telecom APIs. Nothing is persisted.
export const phoneOwnCallURL='/api/world/world63/society?feed=own-call-receipt';
const source='world63-own-call-receipt';
const scoped=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const authenticated=value=>value?.source===source&&value.access==='read-only';
const reasons=new Set(['现场险情','财物纠纷','请求协助']);
const stages=new Map([
 ['awaiting-review','已记录，待核实'],['review-assigned','已分派核实，未派警'],
 ['review-completed','已完成来电初核，未派警']
]);
const scenes=new Map([
 ['near-submission','最近同步的游戏位置仍在提交点附近'],
 ['away-from-submission','最近同步的游戏位置不在提交点附近'],
 ['unconfirmed','当前游戏位置尚未核对']
]);
export function describePhoneOwnCall(call){
 if(!reasons.has(call?.reason)||!stages.has(call.status)||!Number.isSafeInteger(call.at)||call.at<0||
    typeof call.locationAttached!=='boolean')return null;
 const place=call.locationAttached?'已附游戏内位置（提交时）':'未附游戏内位置';
 const scene=call.locationAttached?scenes.get(call.scene):null;
 return [call.reason,stages.get(call.status),place,scene].filter(Boolean).join(' · ');
}
const text={signedOut:'请先登录官网账号，再查看本人回执。',offline:'暂时无法核对正式回执，请刷新。',
 context:'角色或登录状态已变化，未显示旧回执。请刷新核对。'};

export function bindPhoneOwnCallReceipt({status,result,button,active,fetcher=fetch,
 schedule=setTimeout,unschedule=clearTimeout}){
 if(!status||!result||!button)return {clear(){},refresh:async()=>false};
 let pending=null,expiry;
 function hide(){
  result.textContent='';result.hidden=true;
  if(expiry!==undefined){unschedule(expiry);expiry=undefined}
 }
 function clear(){
  const prior=pending;pending=null;prior?.abort.abort();
  hide();status.textContent='';button.disabled=false;
 }
 async function read(url,signal){
  const response=await fetcher(url,{credentials:'same-origin',cache:'no-store',redirect:'error',signal,
   headers:{'X-Xile-Map-Mode':'national-63'}});
  if(!response.ok)return {http:response.status};
  return response.json()
 }
 function refresh(){
  if(!active()){clear();return Promise.resolve(false)}
  if(pending)return pending.promise;
  hide();status.textContent='正在核对本人正式回执…';button.disabled=true;
  const job={abort:new AbortController()};pending=job;
  const live=()=>pending===job&&active()&&!job.abort.signal.aborted;
  job.promise=(async()=>{
   const signal=AbortSignal.any([job.abort.signal,AbortSignal.timeout(6800)]);
   try{
    const reply=await read(phoneOwnCallURL,signal);
    if(!live())return false;
    if(!authenticated(reply)){status.textContent=reply?.http===401?text.signedOut:text.offline;return false}
    if(reply.status==='world-not-ready'){status.textContent='正式世界尚未建立，暂无可查看的回执。';return false}
    if(reply.status==='new-player'){status.textContent='请先在开放世界创建角色。';return false}
    if(reply.status!=='ready'||!scoped(reply.actorScope)||typeof reply.paused!=='boolean'||!Object.hasOwn(reply,'call')){
     status.textContent=text.offline;return false
    }
    const description=reply.call===null?null:describePhoneOwnCall(reply.call);
    if(reply.call!==null&&description===null){status.textContent=text.offline;return false}
    // The same-origin Cookie may change while the first GET is in flight.
    // Recheck the current actor before putting any private receipt on screen.
    const latest=await read(phoneOwnCallURL+'&view=scope',signal);
    if(!live()||signal.aborted)return false;
    if(!authenticated(latest)||latest.status!=='scope'||latest.actorScope!==reply.actorScope){
     status.textContent=text.context;return false
    }
    status.textContent=description?'最近一次正式提交'+(reply.paused?' · 世界暂停':'')+'。':'暂无你的正式接警回执。';
    if(description){result.textContent=description;result.hidden=false}
    expiry=schedule(()=>{
     hide();if(active())status.textContent='请刷新核对最新回执。'
    },15_000);
    return true
   }catch{
    if(live())status.textContent=text.offline;
    return false
   }finally{
    if(pending===job){
     pending=null;button.disabled=false;
     if(!active()){hide();status.textContent=''}
    }
   }
  })();
  return job.promise
 }
 button.addEventListener('click',()=>{void refresh()});
 return {clear,refresh}
}
