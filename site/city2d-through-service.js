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
  if(!Number.isFinite(a)||a<0)continue;
  const b=check(exits,c.end,c.end,destination);
  if(!Number.isFinite(b)||b<0||a+b<c.gap-1e-6||a+b>=(best?.walkingDistance??direct))continue;
  best={kind:'bus',...c.legs[0],to:c.legs.at(-1).to,legs:c.legs,walkingDistance:a+b}
 }
 return best
}

// Cheap shortlist only. The idle pedestrian survey still has to prove both
// walks. Never join the outbound and return halves across a layover.
export function throughCandidates(network,from,to,limit){
 const candidates=[];
 const gap=p=>Math.hypot(p.x-to.x,p.y-to.y);
 for(const {station,distance} of network.boardingStops(from.x,from.y,true)){
  const entry=network.lookup(station.name);
  if(!entry||distance>limit)continue;
  const start=entry.legs.findIndex(l=>l.from===station.name);
  if(start<0)continue;
  const half=entry.legs.length/2,end=start<half?half:entry.legs.length;
  const legs=[];
  for(let i=start;i<end;i++){
   const leg=network.service(entry.legs[i].key);
   if(!leg||leg.from!==(legs.at(-1)?.to??station.name))break;
   legs.push(leg);
   // Stops include a separate arrival platform at each terminal.
   const stop=entry.stops[i+1+(i>=half?1:0)];
   if(stop?.name!==leg.to)break;
   const exit=gap(network.point(stop));
   if(exit<=limit&&distance+exit<gap(from))candidates.push({...legs[0],to:leg.to,legs:legs.slice(),lower:distance+exit})
  }
 }
 return candidates.sort((a,b)=>a.lower-b.lower).slice(0,16)
}
