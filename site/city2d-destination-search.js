// Bounded, local search over registered map features. This is not a street
// geocoder, and a text match never creates an address or a transit station.
const fold=s=>typeof s==='string'?s.normalize('NFKC').toLocaleLowerCase().replace(/[\s·・]/gu,''):'';
const finite=p=>Number.isFinite(p?.[0])&&Number.isFinite(p?.[1]);
export function searchDestinations(entries,query,from,{limit=12}={}){
 const term=fold(String(query??'').slice(0,80));
 if(!term)return [];
 const out=[],seen=new Map();
 for(const entry of entries){
  if(!entry?.key||!fold(entry.name))continue;
  const label=fold(entry.name),aliases=(entry.aliases??[]).map(fold);
  let rank=label===term?0:aliases.includes(term)?1:label.startsWith(term)?2:label.includes(term)?3:
   aliases.some(x=>x.startsWith(term))?4:aliases.some(x=>x.includes(term))?5:Infinity;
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
// Each cursor resolves a new copy of the actual entry coordinates. A
// removed or walled-off doorway is not replaced by a nearby fictitious POI.
export function usableDestination(point,walkable){
 return finite(point)&&walkable(point[0],point[1])?[point[0],point[1]]:null
}
