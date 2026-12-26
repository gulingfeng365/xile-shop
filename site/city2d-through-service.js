// A change of route key can be an intermediate stop on the same vehicle.
// Only join consecutive, directed legs on one side of the terminus.
function position(entry,leg){
 return entry.legs.findIndex(p=>p.key===leg.line.route&&p.from===leg.from&&p.to===leg.to)
}
export function sameRun(book,a,b){
 if(a?.line?.mode!=='公交'||b?.line?.mode!=='公交'||a.to!==b.from)return false;
 const e=book.byKey.get(a.line.route);
 if(!e||e!==book.byKey.get(b.line.route))return false;
 const k=position(e,a);
 return k>=0&&k+1!==e.legs.length/2&&position(e,b)===k+1
}
export function rideGroups(book,legs){
 const groups=[];
 for(let i=0;i<legs.length;i++){
  if(sameRun(book,legs[i-1],legs[i]))groups.at(-1).to=legs[i].to;
  else groups.push({...legs[i]})
 }
 return groups
}
// Prefer a through ride if both short walks are independently proven.
// Keep the original edges for live vehicle identity and arrival checks.
export function throughTrip(book,services,from,destination,station,platform,walk){
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const direct=dist(from,destination);
 if(direct<1700)return null;
 const keys=new Map(services.map(s=>[s.line.route,s]));
 const nearby=(name,p)=>{
  const s=station(name);
  if(!s||Math.abs(s.i*840+420-p.x)>2120||Math.abs(s.j*720+280-p.y)>2180)return null;
  const q=platform(s);
  return q&&dist(p,q)<=1700?q:null
 };
 const candidates=[];
 for(const leg of services){
  const e=book.byKey.get(leg.line.route);
  if(!e||e.legs.length<=2)continue;
  const start=nearby(leg.from,from);
  if(!start)continue;
  const i=position(e,leg);
  if(i<0)continue;
  const legs=[leg];
  for(let j=i+1;j<e.legs.length&&j!==e.legs.length/2;j++){
   const next=keys.get(e.legs[j].key);
   if(!sameRun(book,legs.at(-1),next))break;
   legs.push(next);
   const end=nearby(next.to,destination);
   if(end)candidates.push({start,end,legs:legs.slice(),gap:dist(start,from)+dist(end,destination)})
  }
 }
 // Share identical walks only within this synchronous planning pass.
 // Keep directions separate and never reuse a result after the map changes.
 const approaches=new Map(),exits=new Map();
 function check(cache,point,a,b){
  const key=point.x+','+point.y;
  if(!cache.has(key))cache.set(key,walk(a,b));
  return cache.get(key)
 }
 let best=null;
 for(const c of candidates.sort((a,b)=>a.gap-b.gap)){
  if(c.gap>=(best?.walkingDistance??direct))break;
  const a=check(approaches,c.start,from,c.start);
  // A corrected origin may shorten the measured path. Check each curb
  // independently; a detour at the other end cannot prove this walk.
  if(!Number.isFinite(a)||a<0||a<dist(from,c.start)-1e-6)continue;
  const exitGap=dist(c.end,destination);
  if(a+exitGap>=(best?.walkingDistance??direct))continue;
  const b=check(exits,c.end,c.end,destination);
  if(!Number.isFinite(b)||b<0||b<exitGap-1e-6||a+b>=(best?.walkingDistance??direct))continue;
  best={kind:'bus',...c.legs[0],to:c.legs.at(-1).to,legs:c.legs,walkingDistance:a+b}
 }
 return best
}

// Cheap shortlist only. The idle pedestrian survey still has to prove both
// walks. Never join the outbound and return halves across a layover.
export function throughCandidates(network,from,to,limit){
 const candidates=[],visited=new Map();
 const direct=Math.hypot(from.x-to.x,from.y-to.y);
 if(!(direct>0))return [];
 // boardingStops supplies one nearest stop per line and direction. It
 // need not be reachable on foot. Inspect the other curbs on that run
 // without changing the local boarding/door search radius.
 for(const {station,distance} of network.boardingStops(from.x,from.y,true)){
  const entry=network.lookup(station.name);
  if(!entry||distance>limit)continue;
  const index=entry.legs.findIndex(l=>l.from===station.name);
  if(index<0)continue;
  const half=entry.legs.length/2,reverse=index>=half,bit=reverse?2:1;
  if(visited.get(entry)&bit)continue;
  visited.set(entry,(visited.get(entry)??0)|bit);
  const begin=reverse?half:0,end=begin+half,offset=reverse?1:0;
  const starts=[];
  for(let i=begin;i<=end;i++){
   // Each terminal has separate arrival and departure platforms.
   const stop=entry.stops[i+offset];
   if(!stop)continue;
   const curb=network.point(stop);
   if(starts.length&&Math.abs(curb.x-to.x)<=limit){
    const walk=Math.hypot(curb.x-to.x,curb.y-to.y);
    if(walk<=limit&&walk<direct)for(const start of starts){
     const lower=start.access+walk;
     if(lower<direct)candidates.push({entry,first:start.i,end:i,offset,lower})
    }
   }
   if(i===end||Math.abs(curb.x-from.x)>limit)continue;
   const access=Math.hypot(curb.x-from.x,curb.y-from.y);
   if(access<=limit&&access<direct)starts.push({i,access})
  }
 }
 // Expand only the best pairs. Reject any gap in the live service and
 // keep searching so a missing upstream segment doesn't hide later stops.
 const results=[],seenPairs=new Set();
 for(const {entry,first,end,offset,lower} of candidates.sort((a,b)=>a.lower-b.lower)){
  const a=network.point(entry.stops[first+offset]),b=network.point(entry.stops[end+offset]);
  // The pedestrian survey can only distinguish physical curb pairs.
  // Do not spend the shortlist on overlapping lines; reserve capacity
  // for other curbs. An incomplete service never reserves a pair.
  const pair=[a.x,a.y,b.x,b.y].join(',');
  if(seenPairs.has(pair))continue;
  const legs=[];
  for(let i=first;i<end;i++){
   const leg=network.service(entry.legs[i].key);
   if(!leg||leg.from!==entry.stops[i+offset]?.name||leg.to!==entry.stops[i+offset+1]?.name)break;
   legs.push(leg)
  }
  if(legs.length!==end-first)continue;
  seenPairs.add(pair);
  results.push({...legs[0],to:legs.at(-1).to,legs,lower});
  if(results.length===16)break
 }
 return results
}
