// Cosmetic road phase only. The authoritative published sample never
// substitutes for the server's persisted world or any business time.
export function createTrafficClock(){
 let sample=null;
 return {
  observe(value,receivedAt){
   sample=value&&Number.isSafeInteger(value.worldMs)&&value.worldMs>=0&&
    typeof value.paused==='boolean'&&Number.isFinite(receivedAt)&&receivedAt>=0
    ?{worldMs:value.worldMs,paused:value.paused,receivedAt}:null;
  },
  paused(){return sample?.paused??null},
  phase(frameAt){
   if(!sample||!Number.isFinite(frameAt))return null;
   // A signed pause is a fixed phase; only running snapshots interpolate.
   const elapsed=sample.paused?0:Math.max(0,frameAt-sample.receivedAt);
   return sample.worldMs/50+elapsed;
  }
 };
}

// A traffic phase can be valid while a user has no map character. Never
// infer boarding authority from visible traffic or the absence of a pause.
export function departureIssue(status,result){
 if(status===401)return '请先登录官网账号，再回到站点上车。';
 if(result?.code==='clock-unavailable'||result?.code==='clock-behind-state')
  return '正式世界时钟异常，恢复同步后才能上车。';
 if(status!==200)return '暂时无法核实正式世界状态，请稍后重新打开交通。';
 if(result?.admission==='world-not-ready')return '正式世界尚未初始化，暂不能上车。';
 if(result?.admission==='new-player')return '官网已登录，开放世界角色尚未建档，请前往账户查看。';
 if(!result?.me)return '尚未读取到当前角色，暂不能上车。';
 const sample=result.trafficClock;
 if(!Number.isSafeInteger(sample?.worldMs)||sample.worldMs<0||
    typeof result.paused!=='boolean'||sample.paused!==result.paused)
  return '正式世界时钟异常，恢复同步后才能上车。';
 return result.paused?'正式世界已暂停，可步行到站，恢复运行后才能上车。':'';
}
// One real two-stop service over the existing Silver Ginkgo campus street.
// A departure is shared by every viewer with the same world-clock phase.
export const silverBusStops=['银杏路','大学路'];
export function silverBusAt(t,stops,key){
 if(!Number.isFinite(t)||!stops?.every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)))return null;
 const period=46000,cycle=Math.floor(t/period),route='silver-bus:01';
 if(!Number.isSafeInteger(cycle)||key!=null&&key!==route)return null;
 const phase=t-cycle*period;
 if(phase<0||phase>=period)return null;
 const from=phase<23000?0:1,to=1-from,q=phase%23000;
 const stopped=q<9000;
 const progress=Math.min(1,Math.max(0,(q-9000)/14000));
 const a=stops[from],b=stops[to],x=a.x+(b.x-a.x)*progress;
 const y=a.y+(b.y-a.y)*progress;
 return {route,cycle,x,y,angle:from?Math.PI:0,d:from?-1:1,
  axis:0,bus:true,color:'#317865',stopped,atStop:stopped?silverBusStops[from]:null,
  nextStop:silverBusStops[to],doorX:x+(from?35:-35),doorY:stopped?a.doorY:y,spin:progress*100};
}

// A boarding or alighting interaction may only use the actually drawn
// canonical vehicle at the same stop and service cycle. Client-side
// occupancy may reject the interaction; it must not retime the service.
export function sameSilverDoor(current,rendered,stop){
 return !!current&&!!rendered&&current.stopped===true&&rendered.stopped===true&&
  current.route===rendered.route&&Number.isSafeInteger(current.cycle)&&current.cycle===rendered.cycle&&
  current.atStop===stop&&rendered.atStop===stop&&current.nextStop===rendered.nextStop&&
  Number.isFinite(current.doorX)&&Number.isFinite(current.doorY)&&
  current.doorX===rendered.doorX&&current.doorY===rendered.doorY;
}

export function silverCurbLanding(platform,bus,clear){
 if(!Number.isFinite(platform?.x)||!Number.isFinite(platform?.y)||!bus||!bus.stopped)return null;
 for(const [u,v] of [[0,0],[8,0],[-8,0],[16,0],[-16,0],[0,-8],[0,8]]){
  const p={x:platform.x+u,y:platform.y+v};
  if(Math.hypot(p.x-bus.doorX,p.y-bus.doorY)<44&&clear(p))return p;
 }
 return null;
}

// The destination planner only advertises services with a physical boarding
// adapter. Private vehicles are deliberately outside the public-mode list.
export const publicTripModes=Object.freeze(['公交','出租车','大巴','有轨电车','地铁','高铁','渡轮','航空']);
export function planSilverTrip({from,destination,stops,modes,maxAccess=750,maxWalk=1700}){
 const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
 if(!valid(from)||!valid(destination))return {kind:'unavailable'};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const direct=distance(from,destination);
 const departure=stops?.map((a,i)=>{
  const b=stops[1-i];
  if(!valid(a)||!valid(b))return null;
  return {i,access:distance(a,from),exit:distance(b,destination)};
 }).filter(a=>a&&a.access<=maxAccess&&a.exit<=maxAccess&&a.access+a.exit+36<direct)
 .sort((a,b)=>a.access+a.exit-b.access-b.exit)[0];
 if(modes?.has('公交')&&departure)return {kind:'bus',from:silverBusStops[departure.i],to:silverBusStops[1-departure.i]};
 return direct<=maxWalk?{kind:'walk'}:{kind:'unavailable'};
}
