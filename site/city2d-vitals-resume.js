// Display only. No authority over character state or player actions.
export function vitalsReadIdentity(packet) {
 const cid=packet?.me?.cid, scope=packet?.visualReturnScope, generation=packet?.me?.generation;
 return packet?.readOnly===true&&typeof cid==='string'&&cid.length>0&&cid.length<=128&&cid===cid.trim()&&
  typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&Number.isSafeInteger(generation)&&generation>0?
  {cid,scope,generation}:null;
}
export const sameVitalsIdentity=(a,b)=>!!a&&!!b&&a.scope===b.scope&&a.cid===b.cid&&a.generation===b.generation;
const validVersion=n=>Number.isSafeInteger(n)&&n>0;
const copyMeter=(v,ceiling)=>Number.isSafeInteger(v?.value)&&Number.isSafeInteger(v.max)&&
 v.max>0&&v.max<=ceiling&&v.value>=0&&v.value<=v.max?{value:v.value,max:v.max}:null;
const copiedPair=scene=>{
 const health=copyMeter(scene?.health,100),shield=copyMeter(scene?.shield,140);
 return health&&shield?{health,shield}:null;
};
const mutedPair=Object.freeze({health:null,shield:null});

export function createVitalsResume({visible,identity,idle,read}) {
 let returned=0,away=false,wanted=null,ordinary=null,specific=false,latest=null,overlay=null,blocked=null,stale=false;
 let previousBase,previousOverlay,merged;
 const same=(a,b)=>sameVitalsIdentity(a,b);
 const invalidate=who=>{blocked=who;overlay=null;stale=false};
 function accept(packet,who,asResume) {
  const version=packet?.worldVersion,value=copiedPair(packet?.me?.sceneCondition);
  if(!same(vitalsReadIdentity(packet),who)||!validVersion(version)||!value){
   if(asResume)stale=true;
   return false;
  }
  const prior=same(latest?.who,who)?latest:null;
  if(prior&&version<prior.version){if(asResume){overlay=prior;stale=true}return false;}
  if(!prior||version>prior.version)latest={who,version,value};
  else if(value.health.value!==prior.value.health.value||value.health.max!==prior.value.health.max||
          value.shield.value!==prior.value.shield.value||value.shield.max!==prior.value.shield.max){
   if(asResume){overlay=prior;stale=true}
   return false;
  }
  if(asResume||same(overlay?.who,who))overlay=latest;
  if(same(blocked,who))blocked=null;
  stale=false;
  return true;
 }
 const leave=()=>{if(!away){away=true;returned++;wanted=null;}};
 function beginOrdinary(){
  const t={returned,who:identity(),visible:visible(),resume:false};
  ordinary=t;
  join(t);
  return t;
 }
 function join(t){
  if(wanted&&t?.visible&&t.returned===wanted.returned&&same(t.who,wanted.who)){
   t.resume=true;wanted=null;
  }
 }
 function finishOrdinary(t,status,packet){
  if(ordinary===t)ordinary=null;
  if(!t||t.returned!==returned||!t.visible||!visible())return;
  const now=identity();
  if(t.resume&&!same(now,t.who))return;
  if(t.resume&&(status===401||status===403)){if(same(now,t.who))invalidate(t.who);return;}
  if(status===200&&now)accept(packet,now,t.resume);
  else if(t.resume)stale=true;
 }
 function observeExistingAction(){
  // Never mask a result from the pre-existing authorized action path.
  overlay=null;stale=false;
 }
 async function pump(){
  if(!wanted||!visible()||specific||ordinary||!idle())return;
  const t=wanted;wanted=null;
  if(!same(identity(),t.who))return;
  specific=true;
  try{
   const result=await read(t.who,t.returned);
   if(!visible()||returned!==t.returned||!same(identity(),t.who))return;
   if(result?.status===401||result?.status===403||
      result?.status===200&&!same(vitalsReadIdentity(result.packet),t.who)){
    invalidate(t.who);return;
   }
   if(result?.status!==200){stale=true;return;}
   accept(result.packet,t.who,true);
  }catch{
   if(visible()&&returned===t.returned&&same(identity(),t.who))stale=true;
  }finally{
   specific=false;
   if(wanted)void pump();
  }
 }
 function foreground(){
  if(!away||!visible())return;
  away=false;
  const who=identity();
  if(!who)return;
  wanted={who,returned};
  join(ordinary);
  return pump();
 }
 function projection(base){
  const who=identity(),pair=same(blocked,who)?mutedPair:same(overlay?.who,who)?overlay.value:null;
  if(!pair)return base;
  if(base!==previousBase||pair!==previousOverlay){
   previousBase=base;previousOverlay=pair;merged={...base,...pair};
  }
  return merged;
 }
 return {leave,foreground,pump,beginOrdinary,finishOrdinary,observeExistingAction,projection,episode:()=>returned,stale:()=>stale&&!!identity()};
}

// This flight is GET-only. A normal read of exactly the same URL and life
// may use the original response; the display reader consumes only a clone.
// Commands wait for cancellation/settlement and retain their existing queue.
export function createVitalsReadFlight(fetcher) {
 let active=null;
 function open(url,who,returned){
  if(active)return Promise.resolve(null);
  const control=new AbortController();
  const flight={url,who,returned,control};
  active=flight;
  flight.raw=Promise.resolve().then(()=>fetcher(url,{method:'GET',cache:'no-store',credentials:'same-origin',
   headers:{'X-Xile-Map-Mode':'national-63'},signal:control.signal}));
  flight.done=(async()=>{
   try{
    const response=await flight.raw;
    return {status:response.status,packet:response.ok?await response.clone().json():null};
   }finally{if(active===flight)active=null;}
  })();
  return flight.done;
 }
 function take(url,who,returned,command=false){
  const flight=active;
  if(!flight)return null;
  if(!command&&!flight.control.signal.aborted&&url===flight.url&&returned===flight.returned&&sameVitalsIdentity(who,flight.who))return {response:flight.raw};
  flight.control.abort();
  return {wait:flight.done.catch(()=>null)};
 }
 return {open,take,occupied:()=>active!==null};
}
