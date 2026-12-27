// Initial housing is a map layer owned by the developer world. It is inert
// until explicitly built. No player, assignment, lease or wallet data here.
import {blockKey} from '../../../site/city2d-grid.js';
import {column,row} from '../../../site/city2d-region.js';
import {buildingCount,buildingPlan,locateUnit} from './construction-blocks.js';
import {developTile,connectedRoad,compass} from './construction-roads.js';
import {noRights} from './city2d-national-streets.js';

function check(ok,label){if(!ok)throw Error('初始化住宅校验失败 · '+label)}
const sum=a=>a.reduce((n,v)=>n+v,0);
const empty=()=>[0,0,0,0];
const valid=(i,n)=>Number.isInteger(i)&&i>=0&&i<n;
function search(length,at,target){
 let lo=0,hi=length;
 while(lo+1<hi){
   const mid=(lo+hi)>>>1;
   if(at(mid)<=target)lo=mid;
   else hi=mid;
 }
 return lo;
}
// Apply the same integer quotas as the market, separately per district and
// household size. The tag describes the planned use, never the actual tenure.
export function quotas(r){
 const out=r.bySize.map(n=>Math.floor(n*r.rental/r.units));
 const rest=r.rental-sum(out);
 const order=r.bySize.map((n,i)=>({i,f:n*r.rental%r.units})).sort((a,b)=>b.f-a.f||a.i-b.i);
 for(let j=0;j<rest;j++)out[order[j].i]++;
 return out;
}
export function openConstruction(demand,shard,raw){
 const {city}=demand;
 check(shard.version===1&&shard.city===city&&shard.bytes===raw.length,'城市与数据长度');
 const {stats}=shard;
 check(stats.units===demand.units&&Number.isSafeInteger(stats.buildings)&&stats.buildings>0&&stats.buildings<=demand.units,'套数');
 const sites=[],indexByDoor=new Map(),doors=new Uint32Array(stats.buildings);
 const flags=new Uint8Array(doors.length),starts=new Uint32Array(doors.length);
 const measured={faces:empty(),buildings:0,units:0,floors:0,blocks:0,eastLink:0,westLink:0};
 const blocks=new Set();
 let ptr=0;
 function read(){
   let x=0;
   for(let scale=1;scale<2**35;scale*=128){
     check(ptr<raw.length,'门牌截断');
     const b=raw[ptr++];
     x+=(b&127)*scale;
     if(b<128)return x;
   }
   throw Error('门牌过长');
 }
 for(const r of demand.rows){
   let before=empty();
   const rent=quotas(r);
   for(const site of r.sites){
     const levels=shard.levels[sites.length];
     const n=buildingCount(site,levels);
     check(levels<=99&&n>0,'楼层');
     const first=measured.units,firstBuilding=measured.buildings;
     sites.push({site,levels,first,firstBuilding,before,rent,r});
     before=before.map((a,i)=>a+site.bySize[i]);
     measured.units+=site.units;
     measured.floors+=site.units-Math.floor(site.bySize[0]/2);
     let last=0;
     for(let i=0;i<n;i++){
       const v=read(),door=last+Math.floor(v/8),tag=v%8;
       const b=measured.buildings++;
       check(door>last&&door>=40000&&door<2**32&&door%4<2&&!indexByDoor.has(door),'重复地块');
       const key=Math.floor(door/4);
       if(!blocks.has(key)){
         blocks.add(key);
         measured.blocks++;
         measured[tag%2?'eastLink':'westLink']++;
       }
       indexByDoor.set(door,b);doors[b]=door;starts[b]=sites.length-1;flags[b]=tag;
       measured.faces[tag>>1]++;
       last=door;
     }
   }
   check(before.every((n,i)=>n===r.bySize[i]),'分区户型');
 }
 check(sites.length===shard.levels.length&&ptr===raw.length,'索引长度');
 for(const k of Object.keys(measured))check(String(measured[k])===String(stats[k]),k);
 function building(index){
   if(!valid(index,doors.length))return null;
   const {site,levels,firstBuilding,first,r}=sites[starts[index]];
   const plan=buildingPlan(site,levels,index-firstBuilding),num=doors[index];
   return {city,district:r.district,locality:r.locality,settlementId:site.settlementId,
     index,door:'road-'+num,key:Math.floor(num/4),slot:num%4,
     facing:compass[flags[index]>>1],link:flags[index]%2?1:-1,
     ...plan,first:first+plan.first,floors:plan.floors.map(f=>({...f,first:first+f.first})),...noRights};
 }
 function at(ordinal){
   if(!valid(ordinal,stats.units))return null;
   const rec=sites[search(sites.length,i=>sites[i].first,ordinal)];
   const {site,levels,first,firstBuilding,r,before,rent}=rec;
   const loc=locateUnit(site,levels,ordinal-first);
   const index=firstBuilding+loc.buildingIndex,b=building(index);
   const {floor,slot,beds,targetSize}=loc;
   const k=targetSize-1,a=ordinal-first-sum(site.bySize.slice(0,k))+before[k];
   const part=m=>Math.floor(m*rent[k]/r.bySize[k]);
   const room=floor*100+slot;
   const homeId=b.door+'#'+room;
   return {homeId,city,district:r.district,locality:r.locality,settlementId:site.settlementId,
     ordinal,door:b.door,buildingIndex:index,levels:b.levels,floor,room,slot,beds,targetSize,
     floorKey:b.door+':'+floor,exclusiveGroup:b.door+':'+floor,facing:b.facing,
     layoutKind:beds===1?'independent-studios':'whole-floor-family',familyBeds:beds>1?beds:undefined,
     tenure:part(a+1)>part(a)?'rental':'owned',tenureIsPlan:true,source:'initial-construction',...noRights};
 }
 function resolve(id){
   const m=typeof id==='string'&&/^road-([1-9][0-9]{4,9})#([1-9][0-9]{0,2})0([12])$/.exec(id);
   if(!m)return null;
   const b=building(indexByDoor.get(+m[1])),f=b?.floors[+m[2]-1];
   if(!f||+m[3]>f.slots)return null;
   const u=at(f.first+Number(m[3])-1);
   return u.homeId===id?u:null;
 }
 function tile(base,map){
   const key=base.key;
   const indices=[indexByDoor.get(key*4),indexByDoor.get(key*4+1)];
   const mask=Number(indices[0]!==undefined)+2*Number(indices[1]!==undefined);
   if(!mask)return base;
   const t=developTile(base,city,mask);
   if(!t||t.initialHousing.length!==indices.filter(i=>i!==undefined).length)return base;
   const link=connectedRoad(t,map);
   for(const route of t.initialHousing){
     const b=building(indices[route.slot]);
     if(!b||b.facing!==route.face||b.link!==link)return base;
     const l=t.lots[route.slot];
     const name=(b.locality==='urban'?'住宅楼':'乡居')+' '+(b.index+1)+' 号';
     Object.assign(l,{name,levels:b.levels,h:Math.min(266,70+32*b.levels),
       initialStock:b,verifiedApproach:route.path.at(-1).map((n,i)=>n+(i?t.y:t.x))});
     t.stops[l.plotId][2]=name;
   }
   t.initialRoad={link,from:[t.x+420,t.y+440],to:[t.x+420+840*link,t.y+440]};
   return t;
 }
 function page(start=0,limit=64){
   check(valid(start,stats.units+1)&&valid(limit-1,128),'分页');
   const end=Math.min(stats.units,start+limit);
   return {city,start,rows:Array.from({length:end-start},(_,i)=>at(start+i)),
     next:end===stats.units?null:end,...noRights};
 }
 return {city,stats,at,building,resolve,page,tile,hasBlock:key=>blocks.has(key),blockKeys:()=>blocks.keys(),...noRights};
}

// Overlay only selected initial buildings in the isolated development map. Recheck
// the current map before mounting. A new obstruction leaves the original tile
// untouched. Cache identity follows the base tile rather than its historic key.
export function constructionMap(base,catalogues){
 const byKey=new WeakMap();
 const cityLayers=Array.from(catalogues);
 const view=Object.create(base);
 // The base cache also registers schools, workplaces and existing homes when
 // at() loads a tile. Read through to that live Map without copying or
 // mutating it. Only the small overlay is subject to our eviction policy.
 const added=new Map(),original=base.venues??new Map();
 function* entries(){
   for(const v of original)if(!added.has(v[0]))yield v;
   yield* added;
 }
 view.venues={
   get:id=>added.get(id)??original.get(id),
   has:id=>added.has(id)||original.has(id),
   entries,[Symbol.iterator]:entries,
   *keys(){for(const [key] of entries())yield key},
   *values(){for(const [,value] of entries())yield value},
   forEach(fn,ctx){for(const [key,value] of entries())fn.call(ctx,value,key,this)},
   get size(){let n=original.size;for(const key of added.keys())if(!original.has(key))n++;return n}
 };
 function register(t){
   for(const r of t.initialHousing??t.initialServices){
     const l=t.lots[r.slot];
     added.set(l.plotId,l);
   }
   if(added.size>2048)for(let n=0;n<512;n++)added.delete(added.keys().next().value);
   return t;
 }
 view.at=(x,y)=>{
   const t=base.at(x,y);
   if(!t)return t;
   if(byKey.has(t))return register(byKey.get(t));
   const key=blockKey(column(x),row(y));
   const layer=cityLayers.find(c=>c.hasBlock(key));
   if(!layer||t.key!==key)return t;
   const built=layer.tile(t,base);
   if(built===t){
     for(const l of t.lots??[])added.delete(l.plotId);
     return t;
   }
   byKey.set(t,built);
   return register(built);
 };
 return view;
}
