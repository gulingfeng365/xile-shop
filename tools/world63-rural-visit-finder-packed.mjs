// #1082 public visitor address index. Reuse the current single Finder and
// existing R804 public physical cottage owner; no formal dwelling or motion.
export function verifiedRuralVisitDestinations({owner,national,seats,cityNames,getMap,walkable,readDoor}){
 if(!owner||!national||!Array.isArray(seats)||seats.length!==63||!Array.isArray(cityNames)||cityNames.length!==63||typeof getMap!=='function'||typeof walkable!=='function'||typeof readDoor!=='function')return [];
 // Exact public feeder receipts already independently verified in #1208/#1219.
 // These are physical visitor points, not a household, room lease or title.
 const publicEntrances=[
  {name:'潮市区新村31',source:'YD-CG-02/village/0153',district:'YD-CG-02-D04',home:'road-203880457#101',door:[10399916,1761388],landing:[10399916,1761412]},
  {name:'辰湾区新村9',source:'YD-BC-02/village/0005',district:'YD-BC-02-D01',home:'road-597308753#101',door:[12530156,5161228],landing:[12530156,5161252]}
 ];
 const matches=(a,b)=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]===b[0]&&a[1]===b[1];
 const result=[];
 for(const p of publicEntrances){
  const city=seats.findIndex(s=>s?.id===p.source.split('/')[0]),building=p.home.slice(0,-4);
  if(city<0||typeof cityNames[city]!=='string'||!cityNames[city])continue;
  result.push({key:'physical-rural-visit:'+p.home,name:p.name,near:p.landing.slice(),city,
   detail:cityNames[city]+' · 既有民居访客入口（非住房登记、产权或入住）',aliases:[cityNames[city]+p.name,p.name+'民居',p.name+'访客入口'],ruralVisitPhysical:true,
   point(){
    try{
     const map=getMap(),tile=map?.at(...p.door);
     if(!tile||tile.lake||tile.water||tile.ruralFeeder?.source!==p.source||
        !matches(tile.stops?.[building]?.slice(0,2),p.door))return null;
     const found=readDoor(map,p.home,p.landing,(u,v)=>walkable(u,v,0));
     if(!found||found.home!==p.home||found.lot!==map.venues?.get(building)||
        found.lot.plotId!==building||found.lot.ruralSettlement!==p.source||
        !matches(found.streetFoot,p.landing))return null;
     return p.landing.slice();
    }catch{return null}
   }});
 }
 return result;
}
const nameCity='/city2d.js',nameShell='/open-world.html',nameVisit='/city2d-rural-visit.js',cacheMarker='g10rural-visit-finder-v1';
const ensure=(value,msg)=>{if(!value)throw Error(msg)};
const replace=(source,before,after)=>{ensure(source.split(before).length===2,'unique-source-anchor:'+before.slice(0,100));const next=source.replace(before,()=>after);ensure(next.split(after).length===2&&next.replace(after,()=>before)===source,'source inverse');return next};
const insertion='for(const entry of verifiedExpansionDestinations({owner:world63OwnerPlay,national,sites:liveExpansionManifest,seats,cityNames,width,originY,getMap:()=>world,walkable,pedestrianRoadPlace,onRoad}))rows.push(entry);';
const selector=`if(entry.expansionPhysical&&deferRuralRoute(entry.name,entry.near[0],entry.near[1],()=>{
   if(!$('travel').open)return;
   const current=matched.find(q=>q.key===entry.key&&q.expansionPhysical);
   if(current)select(current);
  }))return;`;
export function ruralFinderPatchPlan(){
 const anchor='const destinationTile=(i,j)=>world.at(i*width,originY(j));';
 return [
  {id:'only-public-verified-visit-index',before:anchor,after:anchor+'\n'+verifiedRuralVisitDestinations.toString()},
  {id:'reuse-current-single-catalogue',before:insertion,after:insertion+'\n for(const entry of verifiedRuralVisitDestinations({owner:world63OwnerPlay,national,seats,cityNames,getMap:()=>world,walkable,readDoor:ruralVisitDoor}))rows.push(entry);'},
  {id:'strict-physical-landing-no-nearby-surrogate',before:'const station=entry.expansionPhysical||entry.busSide||',after:'const station=entry.ruralVisitPhysical||entry.expansionPhysical||entry.busSide||'},
  {id:'reuse-existing-terrain-load-and-select',before:selector,after:selector.replace('entry.expansionPhysical&&','(entry.expansionPhysical||entry.ruralVisitPhysical)&&').replace('q.key===entry.key&&q.expansionPhysical','q.key===entry.key&&(q.expansionPhysical||q.ruralVisitPhysical)')}
 ];
}
export function patchRuralVisitFinder(city,shell){
 ensure(typeof city==='string'&&typeof shell==='string'&&city.includes('import {makeRuralVisitView,restoreRuralVisit,ruralVisitDoor')&&city.includes('function laterRailVisualPose')&&!city.includes('function verifiedRuralVisitDestinations'),'parent visit/rail or finder drift');
 const changes=ruralFinderPatchPlan();let next=city;for(const c of changes)next=replace(next,c.before,c.after);
 let inverse=next;for(const c of [...changes].reverse())inverse=replace(inverse,c.after,c.before);ensure(inverse===city,'city inverse');
 const found=[...shell.matchAll(/\/world63-assets\/city2d\.js\?v=[^"']+/g)];ensure(found.length===1&&!found[0][0].includes(cacheMarker),'shell cache drift');
 const before=found[0][0],after=before+'-'+cacheMarker,newShell=replace(shell,before,after);
 return {city:next,shell:newShell,changes,shellChange:{before,after}};
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const dec=async s=>await new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
const enc=async t=>{const b=new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
export async function composeRuralVisitFinder(parts,pin){
 ensure(parts instanceof Map&&parts.size===pin.moduleCount,'module count drift');
 const main0=parts.get('worker.js');ensure(await digest(main0)===pin.mainSha,'main parent drift');
 const assets=new Map();for(const m of main0.matchAll(pat)){ensure(!assets.has(m[1]),'duplicate asset');assets.set(m[1],{slot:m[0],gzip:m[2]})}
 ensure(assets.size===pin.assetCount,'asset count drift');
 const city=await dec(assets.get(nameCity).gzip),shell=await dec(assets.get(nameShell).gzip),visit=await dec(assets.get(nameVisit).gzip);
 ensure(await digest(city)===pin.citySha&&await digest(shell)===pin.shellSha&&await digest(visit)===pin.visitSha,'asset pin drift');
 const patch=patchRuralVisitFinder(city,shell),changed=[],rollback=[];let main=main0;
 for(const [name,oldBody,body]of [[nameCity,city,patch.city],[nameShell,shell,patch.shell]]){
  const old=assets.get(name),gzip=await enc(body),after='"'+name+'":"'+gzip+'"';ensure(await dec(gzip)===body,'gzip roundtrip');
  main=replace(main,old.slot,after);rollback.push({before:old.slot,after});changed.push({name,before:await digest(oldBody),after:await digest(body)});
 }
 const next=new Map(parts);next.set('worker.js',main);const restored=undoRuralVisitFinder(next,rollback);
 ensure([...parts].every(([name,body])=>restored.get(name)===body),'full inverse');
 const nassets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));ensure(nassets.size===assets.size,'asset count changed');
 for(const [name,v]of assets)if(name!==nameCity&&name!==nameShell)ensure(nassets.get(name)===v.gzip,'unrelated asset changed:'+name);
 return {next,rollback,proof:{before:pin.mainSha,after:await digest(main),inverse:await digest(restored.get('worker.js')),changed,unchangedAssets:assets.size-2,unchangedModules:parts.size-1,physicalAddresses:2,formalRegistrations:0,formalWrites:0}};
}
export function undoRuralVisitFinder(next,rollback){
 const restored=new Map(next);let main=restored.get('worker.js');for(const p of [...rollback].reverse())main=replace(main,p.after,p.before);restored.set('worker.js',main);return restored;
}
