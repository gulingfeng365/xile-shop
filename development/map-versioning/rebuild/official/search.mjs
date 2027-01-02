// Select only shards that could contain the requested address. Exact public
// ids resolve across the country. Generic categories prefer nearby districts.
import {createDistrictDoorSearch} from '../door-search.mjs';
import {buildingPrefix} from '../../../../site/city2d-map-contract.js';
const fold=s=>s.normalize('NFKC').toLowerCase().replaceAll(' ','');
const squared=(x,y,p)=>(p[0]-x)**2+(p[1]-y)**2;
const compare=(a,b)=>a[0]-b[0]||a[1]-b[1]||a[2].localeCompare(b[2],'en');

export async function openNames(packed,pin) {
 const bytes=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
 const [digest,rows]=await new Response(new Blob([bytes]).stream()
  .pipeThrough(new DecompressionStream('gzip'))).json();
 if(digest!==pin.manifestDigest||rows.length!==296)throw Error('unavailable search metadata');
 return new Map(rows.map(r=>[r[0],r]));
}
function areas(view,rows,term,point) {
 const id=view.districtFor(term.trim().toLowerCase());
 if(id)return [id];
 const text=fold(term),here=view.districtAt(...point),best=[];
 if(!text||text.length>80||/^[0-9]+$/.test(text)||text.startsWith('xlb-'))return [];
 for(const [key,district,city,, ,places,doors] of rows.values()){
  const region=key===here;
  let rank=region?4:6;
  let nearest=Infinity;
  const q=text.startsWith(city)?text.slice(city.length):text;
  if(district&&q.startsWith(district))rank=2;
  else if(q!==text)rank=3;
  for(const [name,x,y] of places){
   const d=squared(x,y,point);
   if(q.startsWith(name)||q.endsWith(name))rank=Math.min(rank,1);
   else if(q.length>=2&&name.includes(q))rank=Math.min(rank,3);
   nearest=Math.min(nearest,d);
  }
  for(const name of doors){
   if(name===term||fold(name)===text){rank=0;break}
   if(q.length>=2&&name.includes(q))rank=Math.min(rank,3);
  }
  best.push([rank,nearest,key]);
 }
 best.sort(compare);
 const top=best[0][0];
 return best.filter(r=>r[0]===top||top>=4&&r[0]<=6).slice(0,top>=4?2:4).map(r=>r[2]);
}

export function serverDoorSearch({view,rows,readDistrict}){
 const hot=new Map();
 async function lookup(id){
  if(hot.has(id))return hot.get(id);
  const shard=await readDistrict(id);
  const directory=[{id,places:shard.places.map(p=>p.id),doors:shard.legacy.map(r=>r[0])}];
  if(shard.district!==id||shard.places.some(p=>view.districtFor(buildingPrefix(p.id)+'1')!==id)||
   directory[0].doors.some(d=>view.districtFor(d)!==id))throw Error('district directory changed');
  // Another request may have completed the same signed shard during our own read.
  // Reuse only its completed in-memory index, never a cross-request I/O promise.
  if(hot.has(id))return hot.get(id);
  const index=createDistrictDoorSearch({pin:view.pin,manifest:view.manifest,directory:()=>directory,
    district:key=>key===id?shard:null},[id]);
  if(hot.size>=2)hot.delete(hot.keys().next().value);
  hot.set(id,index);
  return index;
 }
 return {pin:view.pin,async search(term,{point,limit}){
  const ids=areas(view,rows,term,point),ordered=[];
  for(const id of ids){
   const hits=(await lookup(id)).search(term,{point,limit});
   for(const row of hits)ordered.push([row.name===term||row.id===term?0:1,squared(...row.point,point),row.id,row]);
  }
  return ordered.sort(compare).slice(0,limit).map(r=>r[3]);
 }};
}
