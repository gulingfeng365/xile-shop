// Bounded, local search over registered map features. This is not a street
// geocoder, and a text match never creates an address or a transit station.
const fold=s=>typeof s==='string'?s.normalize('NFKC').toLocaleLowerCase().replace(/[\s·・]/gu,''):'';
export const destinationSearchTerm=fold;
const finite=p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]);
// A neighbourhood survey repaints the same catalogue in batches. Retain
// only the last text match, never a location, route or service decision.
const lastMatch=new WeakMap();
function destinationRank(entry,term){
 let saved=lastMatch.get(entry);
 const names=entry.aliases;
 if(!saved||entry.name!==saved.name||saved.names.length!==(names?.length??0)||
    saved.names.some((name,i)=>name!==names[i])){
  saved={name:entry.name,names:names?.slice()??[],label:fold(entry.name),aliases:(names??[]).map(fold)};
  lastMatch.set(entry,saved);
 }
 if(saved.term===term)return saved.rank;
 const {label,aliases}=saved;
 const rank=!label?Infinity:label===term?0:aliases.includes(term)?1:label.startsWith(term)?2:label.includes(term)?3:
  aliases.some(x=>x.startsWith(term))?4:aliases.some(x=>x.includes(term))?5:Infinity;
 saved.term=term;saved.rank=rank;
 return rank;
}
export function searchDestinations(entries,query,from,{limit=12}={}){
 const term=fold(String(query??'').slice(0,80));
 if(!term)return [];
 const out=[],seen=new Map();
 for(const entry of entries){
  if(!entry?.key||!entry.name)continue;
  const rank=destinationRank(entry,term);
  if(rank===Infinity)continue;
  const distance=finite(from)&&finite(entry.near)?Math.hypot(from[0]-entry.near[0],from[1]-entry.near[1]):Infinity;
  const match={entry,rank,distance},before=seen.get(entry.key);
  if(!before||rank<before.rank||rank===before.rank&&distance<before.distance)seen.set(entry.key,match);
 }
 out.push(...seen.values());
 out.sort((a,b)=>a.rank-b.rank||a.distance-b.distance||a.entry.name.localeCompare(b.entry.name,'zh-CN')||
  a.entry.key.localeCompare(b.entry.key));
 return out.slice(0,Math.max(1,Math.min(24,limit))).map(q=>q.entry)
}
// Preserve the surveyed stop ID and distinguish it from similarly named
// places using only the already-verified operating services at that stop.
export function busFinderIdentity(station,city,services){
 if(typeof station!=='string'||!station)return null;
 const names=[...new Set((services??[]).filter(l=>l?.line?.mode==='公交'&&l.line.route&&
  (l.from===station||l.to===station)).map(l=>l.line.name).filter(Boolean))];
 if(!names.length)return null;
 const aliases=[station];
 if(city)aliases.push(city+station,city+station+(station.endsWith('站')?'牌':'站牌'));
 for(const line of names){
  aliases.push(line,line+station);
  if(city)aliases.push(city+line,city+line+station);
 }
 return {detail:[city,...names,'运营中'].filter(Boolean).join(' · '),aliases:[...new Set(aliases)]};
}
// Each cursor resolves a new copy of the actual entry coordinates. A
// removed or walled-off doorway is not replaced by a nearby fictitious POI.
export function usableDestination(point,walkable){
 return finite(point)&&walkable(point[0],point[1])?[point[0],point[1]]:null
}

// Match the national map scale. Small distances stay in metres rather
// than rounding distinctly placed entrances and stops to 0.0 km.
export function destinationDistanceLabel(metres){
 if(!Number.isFinite(metres)||metres<0)return '';
 if(metres<1)return metres===0?'当前位置':'不足 1 米';
 return metres<1000?Math.floor(metres)+' 米':(metres/1000).toFixed(metres<10000?2:1)+' 公里'
}
export function walkShortcutIds(core,favorites,projects,nearby=[]){
 return [...new Set([...core,...favorites,...projects,...nearby])].filter(id=>typeof id==='string'&&id.length)
}
export function bulkTransitModes(operable){
 const count=operable.length,all=count>0&&operable.every(Boolean);
 return {enabled:count>0,all,next:count>0&&!all}
}

// Civic and work shortcuts resolve the very same real map entrance used by
// Find a Place. Do not replace an explicit but missing door with a station.

// A blocked surveyed entrance can use a clearly labelled nearby ground
// point. A missing anchor is different: never invent an area or station.
// Arrival does not require centimetre or one-metre coincidence with the pin.
export function destinationAccess(point,walkable,{approximate=false,maxRadius=432,safeArea=null}={}){
 // Area markers are often nominal road centres. A nearby destination
 // needs a foot-sized margin and a continuous approach from at least
 // one side. This predicate is deliberately opt-in for area rows only.
 const accept=safeArea?(x,y)=>{
  if(!safeArea(x,y)||!walkable(x,y))return false;
  let approach=false;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   if(!safeArea(x+dx*8,y+dy*8))return false;
   if(approach)continue;
   let open=true;
   for(let i=2;i<=24;i+=2)if(!walkable(x+dx*i,y+dy*i)||!safeArea(x+dx*i,y+dy*i)){open=false;break}
   if(open)approach=true;
  }
  return approach;
 }:walkable;
 const exact=usableDestination(point,accept);
 if(exact)return {point:exact,approximate:false};
 if(!approximate||!finite(point))return null;
 if(!Number.isFinite(maxRadius)||maxRadius<=0)return null;
 const limit=Math.min(maxRadius,432),step=safeArea?12:48;
 for(let radius=step;radius<=limit;radius+=step){
  const count=radius<144?8:16;
  for(let n=0;n<count;n++){
   const angle=n/count*Math.PI*2,p=[point[0]+Math.cos(angle)*radius,point[1]+Math.sin(angle)*radius];
   if(accept(...p))return {point:p,approximate:true};
  }
 }
 // Ray samples can miss a walkable gap beside a real door. Search the same
 // nearby band on a one-metre grid; still never invent a place without an anchor.
 const grid=24,reach=Math.floor(limit/grid)*grid;
 let best=null,bestGap=Infinity;
 for(let dy=-reach;dy<=reach;dy+=grid)for(let dx=-reach;dx<=reach;dx+=grid){
  const gap=Math.hypot(dx,dy);
  if(gap<1||gap>limit||gap>=bestGap)continue;
  const p=[point[0]+dx,point[1]+dy];
  if(!accept(...p))continue;
  best=p;bestGap=gap;
 }
 return best?{point:best,approximate:true}:null;
}
export function resolveSafeDestination(name,point,walkable,{approximate=true,safeArea=null}={}){
 const access=destinationAccess(point,walkable,{approximate,safeArea});
 if(!access)return null;
 return {name:access.approximate&&typeof name==='string'&&!name.endsWith('（附近）')?name+'（附近）':name,
  point:access.point,approximate:access.approximate};
}
export function unreachableDestinationCaption(name,reason='blank'){
 const label=typeof name==='string'&&name?name:'这个地点';
 if(reason==='restricted')return '「'+label+'」位于限制区域，无法开始自动导航。请另选开放入口。';
 if(reason==='roadless')return '「'+label+'」附近没有核实可走的出入口，无法开始自动导航。请改选附近街道。';
 return '没有核对到「'+label+'」的可步行入口。空白处不会生成新地点。请另选入口。';
}
export function* destinationSurveyCells(home,areas,maximum=48){
 const seen=new Set();
 function* around(point,span){
  if(!point||!Number.isInteger(point.i)||!Number.isInteger(point.j))return;
  for(let radius=0;radius<=span;radius++)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
   const cell=[point.i+dx,point.j+dy],key=cell.join(',');
   if(seen.size>=maximum)return;
   if(!seen.has(key)){seen.add(key);yield cell}
  }
 }
 for(const area of areas.slice(0,3))yield* around(area,1);
 yield* around(home,2);
}

// A rented home is a real door interaction, not an approximate map pin.
// Use the same 10-unit points as the foot path. Do not widen near() for all
// interactions or put a player on a road just to get close to a door.
export function rentalDoorAccess(tile,id,walkable,streetPlace,preferred){
 const door=tile?.stops?.[id];
 if(!finite(door)||typeof streetPlace!=='function')return null;
 const [x,y]=door;
 const stops=Object.entries(tile.stops);
 const canStand=(u,v)=>Math.hypot(u-x,v-y)<29&&walkable(u,v)&&!streetPlace(u,v)&&
  stops.find(([,p])=>Math.hypot(p[0]-u,p[1]-v)<29)?.[0]===id;
 // Leaving a home should use the actual previously walked approach when
 // it still belongs to this door. Refresh and changed obstacles use the grid.
 if(finite(preferred)&&canStand(preferred[0],preferred[1]))return {point:preferred.slice(0,2),approximate:false};
 let best=null,bestGap=Infinity;
 for(let v=Math.ceil((y-28)/10)*10;v<=y+28;v+=10)for(let u=Math.ceil((x-28)/10)*10;u<=x+28;u+=10){
  const gap=Math.hypot(u-x,v-y);
  if(gap>=bestGap||!canStand(u,v))continue;
  best=[u,v];bestGap=gap
 }
 return best?{point:best,approximate:false}:null
}

export function civicDestination(target,{lookup,walkable,streetPlace,approximate=false,nearbyGround=null}){
 if(!target?.name||!Number.isInteger(target.i)||!Number.isInteger(target.j))return null;
 const tile=lookup(target.i,target.j);
 if(!tile?.stops)return null;
 const explicit=target.door??target.id;
 let id=explicit;
 if(!id&&target.kind==='city-center'){
  const civic=tile.lots?.find(lot=>lot.use==='civic'&&!lot.site&&(
    lot.name===target.landmark||/^district-\d+-0$/.test(lot.plotId)||/市政厅|政务大厅/.test(lot.name)));
  id=civic?.plotId;
 }
 id??=tile.key?'stop'+tile.key:'bus';
 const result=target.kind==='rented-apartment'
  ?rentalDoorAccess(tile,id,walkable,streetPlace):destinationAccess(tile.stops[id],walkable)||
   (approximate&&explicit&&nearbyGround?destinationAccess(tile.stops[id],walkable,
    {approximate:true,safeArea:(x,y)=>nearbyGround(tile,x,y)}):null);
 return result?{id,name:target.name,city:target.city,point:result.point,...(result.approximate?{approximate:true}:{})}:null;
}


// Distinguish a disabled option from a completed search with no suitable bus.
export function unboardedTripCaption(name,kind,busRequested){
 if(kind==='unavailable')return busRequested
  ?'没找到能接到「'+name+'」的公交路线。全程步行也未核实，当前路线无解。可改选其他入口或尝试步行。'
  :'未选择公交，也暂未核验从当前位置到「'+name+'」的全程步行路线。请另选入口或尝试步行。';
 return '步行到 '+name+'。'+(busRequested?'没有更合适且已运行的公交线路。':'未选择公交，按已核验的步行路线前往。')
}
export function partialTripCaption(name,plan){
 const last=plan?.legs?.at(-1)?.to??plan?.lastStop??plan?.to;
 if(!last)return '当前没有可确认的最后一站，暂不出发。';
 const remaining=Number.isFinite(plan.remaining)&&plan.remaining>=0
  ?'，距 '+name+' 约 '+Math.round(plan.remaining/24)+' 米（直线）':'';
 // A distance-only candidate is not a proven walk. Recheck at the curb.
 return '公共交通可到的最后一站是 '+last+remaining+'。下车后会再核对剩余步行路线，没有确认可走的路就留在站边。';
}

// Empty Finder results come from surveyed local cells, never default favourites.
export function nearbyDestinations(entries,from,{resolve,maxDistance=2880,limit=12}={}){
 if(!finite(from)||!Number.isFinite(maxDistance)||maxDistance<=0||typeof resolve!=='function')return [];
 const seenKeys=new Set(),seenDoors=new Set(),seenNames=new Set(),list=[];
 const gap=p=>finite(p)?Math.hypot(p[0]-from[0],p[1]-from[1]):Infinity;
 for(const entry of entries){
  const label=fold(entry?.name);
  if(!entry?.key||!label||seenKeys.has(entry.key)||seenNames.has(label)||gap(entry.near)>maxDistance)continue;
  const p=resolve(entry);
  if(gap(p)>maxDistance)continue;
  const door=p[0]+','+p[1];
  if(seenDoors.has(door))continue;
  seenKeys.add(entry.key);seenDoors.add(door);seenNames.add(label);list.push({entry,point:p,distance:gap(p)});
 }
 return list.sort((a,b)=>a.distance-b.distance||a.entry.key.localeCompare(b.entry.key)).slice(0,limit)
}
