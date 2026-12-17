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
 }).filter(a=>a&&a.access<=maxAccess&&a.access+a.exit+(a.exit>maxAccess?Math.max(36,direct*.1):36)<direct)
 .sort((a,b)=>a.access+a.exit-b.access-b.exit)[0];
 if(modes?.has('公交')&&departure){
  const endpoints={from:silverBusStops[departure.i],to:silverBusStops[1-departure.i]};
  if(departure.exit<=maxAccess)return {kind:'bus',...endpoints};
  return {kind:'bus-partial',...endpoints,remaining:departure.exit,walkCandidate:departure.exit<=maxWalk};
 }
 return direct<=maxWalk?{kind:'walk'}:{kind:'unavailable'};
}

// Route selection may see several surveyed physical services, but still
// authorizes exactly one driven leg. Remaining walking is a separate plan.
export function planPhysicalBusTrip({from,destination,services,floorPoint,modes,maxAccess=750,maxWalk=1700}){
 const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
 if(!valid(from)||!valid(destination))return {kind:'unavailable'};
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),direct=distance(from,destination);
 let best=null;
 if(modes?.has('公交'))for(const leg of services??[]){
  if(leg.line?.mode!=='公交'||leg.from===leg.to)continue;
  const a=floorPoint(leg.from),b=floorPoint(leg.to);
  if(!valid(a)||!valid(b))continue;
  const access=distance(a,from),exit=distance(b,destination),partial=exit>maxAccess;
  const score=access+exit+(partial?Math.max(36,direct*.1):36);
  if(access>maxAccess||score>=direct)continue;
  if(!best||(best.partial&&!partial)||(best.partial===partial&&score<best.score))
   best={leg,partial,score,exit}
 }
 if(!best)return direct<=maxWalk?{kind:'walk'}:{kind:'unavailable'};
 const {leg:{from:begin,to,line},partial,exit}=best;
 return partial?{kind:'bus-partial',from:begin,to,line,remaining:exit,walkCandidate:exit<=maxWalk}:
  {kind:'bus',from:begin,to,line}
}
