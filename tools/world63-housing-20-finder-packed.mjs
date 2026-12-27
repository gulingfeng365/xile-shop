// One alias per actual, already-mounted expansion; the original national
// destination catalogue remains the only search/navigation registry.
export function verifiedExpansionDestinations({owner,national,sites,seats,cityNames,width,originY,getMap,walkable,pedestrianRoadPlace,onRoad}){
 if(!owner||!national||!Array.isArray(sites)||!Array.isArray(seats)||seats.length!==63||cityNames.length!==63||!Number.isFinite(width)||typeof originY!=='function'||typeof getMap!=='function')return [];
 const suffix=' · 扩建片区',anchors=new Map(),positions=new Set(),dupes=new Set(),rows=[];
 for(const spec of sites){
  if(!spec||typeof spec.source!=='string'||typeof spec.district!=='string'||typeof spec.name!=='string'||![spec.i,spec.j].every(Number.isSafeInteger))continue;
  const pos=spec.i+':'+spec.j;
  if(positions.has(pos))dupes.add(pos);positions.add(pos);
  if(!spec.name.endsWith(suffix))anchors.set(spec.district+'|'+spec.source,spec);
 }
 const matched=new Set();
 for(const spec of sites){
  if(!spec||typeof spec.name!=='string'||!spec.name.endsWith(suffix)||![spec.i,spec.j].every(Number.isSafeInteger))continue;
  const a=anchors.get(spec.district+'|'+spec.source),pos=spec.i+':'+spec.j;
  if(!a||a.name+suffix!==spec.name||dupes.has(pos)||matched.has(pos)||Math.abs(a.i-spec.i)<=2&&Math.abs(a.j-spec.j)<=2)continue;
  const city=seats.findIndex(s=>s.id===spec.source.split('/')[0]);
  if(city<0||!cityNames[city])continue;
  const {i,j,district,source,name}=spec,left=i*width,top=originY(j),near=[left+width/2,top+220],label=cityNames[city]+' · 物理街区入口（不登记住房，不代表设施营业）';
  if(!near.every(Number.isFinite))continue;
  matched.add(pos);
  rows.push({key:'physical-infill:'+pos,name,near,detail:label,city,
   aliases:[a.name,cityNames[city]+name,name+'社区服务站'],expansionPhysical:true,
   point(){
    const map=getMap(),tile=map?.at(...near);
    if(!tile||tile.x!==left||tile.y!==top||!Number.isSafeInteger(tile.key)||tile.lake||tile.water||tile.network?.tunnel||
       tile.area!==name+' · 新建聚居街区'||tile.districtSettlement?.id!==source||tile.districtSettlement?.district!==district||
       tile.districtSettlement?.modelOnlyGeometry!==false||tile.districtSettlement?.rightsAssigned!==false)return null;
    // The verified centre lot is slot 0, a physical civic building. Never
    // treat a private address, another building, or a replaced venue as this place.
    const id='road-'+tile.key*4,lot=tile.lots?.[0],door=tile.stops?.[id],foot=lot?.verifiedApproach;
    if(!lot||lot.plotId!==id||lot.use!=='civic'||lot.name!==name+'社区服务站'||lot.districtSettlement!==source||
       lot.closed||lot.site||lot.rebuilt||lot.firm!=null||lot.branch!=null||lot.terminal||map.venues?.get(id)!==lot||
       !Array.isArray(door)||door[2]!==lot.name||!Array.isArray(foot)||![door[0],door[1],foot[0],foot[1]].every(Number.isFinite))return null;
    const distance=Math.hypot(foot[0]-door[0],foot[1]-door[1]);
    if(!(distance>=1&&distance<=24.001))return null;
    const check=(u,v)=>map.at(u,v)===tile&&!pedestrianRoadPlace(tile,u,v)&&!onRoad(tile,u,v)&&walkable(u,v,0);
    const n=Math.ceil(distance/3);
    for(let k=0;k<=n;k++)if(!check(door[0]+(foot[0]-door[0])*k/n,door[1]+(foot[1]-door[1])*k/n))return null;
    return door.slice(0,2);
   }});
 }
 return rows;
}

const manifestName='/city2d-district-infill-manifest.js',cityName='/city2d.js',shellName='/open-world.html',infillName='/city2d-district-infill.js';
const marker='housing1060-search-v1';
export const sha=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
function check(condition,msg){if(!condition)throw Error(msg)}
function once(text,old,replacement){
 check(text.includes(old)&&text.indexOf(old)===text.lastIndexOf(old),'source-anchor-drift:'+old.slice(0,100));return text.replace(old,replacement);
}
export function patchExpansionFinder(city,manifestRef){
 check(/^\.\/city2d-district-infill-manifest\.js\?v=[A-Za-z0-9.-]+$/.test(manifestRef),'manifest-reference-invalid');
 check(!city.includes('verifiedExpansionDestinations')&&!city.includes('liveExpansionManifest'),'already-installed');
 let next="import {districtInfillSites as liveExpansionManifest} from '"+manifestRef+"';\n"+city;
 const anchor='const destinationTile=(i,j)=>world.at(i*width,originY(j));';
 next=once(next,anchor,anchor+'\n'+verifiedExpansionDestinations.toString()+'\n');
 const insertion="for(const q of destinationAreas)place(q,";
 next=once(next,insertion,"for(const entry of verifiedExpansionDestinations({owner:world63OwnerPlay,national,sites:liveExpansionManifest,seats,cityNames,width,originY,getMap:()=>world,walkable,pedestrianRoadPlace,onRoad}))rows.push(entry);\n "+insertion);
 const exact='const station=entry.busSide||';
 next=once(next,exact,'const station=entry.expansionPhysical||entry.busSide||');
 const selection='if(Number.isInteger(entry.legacyDistrictIndex)){';
 next=once(next,selection,`if(entry.expansionPhysical&&deferRuralRoute(entry.name,entry.near[0],entry.near[1],()=>{
   if(!$('travel').open)return;
   const current=matched.find(q=>q.key===entry.key&&q.expansionPhysical);
   if(current)select(current);
  }))return;
  `+selection);
 return next;
}
const pat=/"(\/[A-Za-z0-9._/-]+)":"(H4sI[A-Za-z0-9+/=]+)"/g;
const dec=async b64=>new TextDecoder().decode(await new Response(new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const enc=async s=>{const b=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let out='';for(let i=0;i<b.length;i+=8192)out+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(out)};
export async function composeExpansionFinder(parts,expected){
 check(parts instanceof Map&&parts.size===expected.moduleCount,'module-count-drift');
 const oldMain=parts.get('worker.js');check(typeof oldMain==='string'&&await sha(oldMain)===expected.mainSha,'mother-drift');
 const assets=new Map();for(const m of oldMain.matchAll(pat)){check(!assets.has(m[1]),'duplicate-asset');assets.set(m[1],{slot:m[0],b64:m[2]})}
 check(assets.size===expected.assetCount,'asset-count-drift');
 const read=async name=>{const a=assets.get(name);check(a,'missing:'+name);return dec(a.b64)};
 const [city,shell,manifest,infill]=await Promise.all([read(cityName),read(shellName),read(manifestName),read(infillName)]);
 check(await sha(city)===expected.citySha&&await sha(shell)===expected.shellSha&&await sha(manifest)===expected.manifestSha,'asset-parent-drift');
 const refMatch=[...infill.matchAll(/\.\/city2d-district-infill-manifest\.js\?v=[^'"]+/g)];
 check(refMatch.length===1&&refMatch[0][0]===expected.manifestRef,'manifest-cache-drift');
 const arr=JSON.parse(manifest.match(/export const districtInfillSites=(\[.*?\]);/s)[1]);
 const old=arr.filter(s=>!s.name.endsWith(' · 扩建片区'));
 check(old.length===233&&arr.length===253,'not-the-verified-mounted-map');
 const nextCity=patchExpansionFinder(city,expected.manifestRef);
 const cachePattern=/city2d\.js\?v=[^'"\s<>]+/g,oldRef=[...shell.matchAll(cachePattern)];
 check(oldRef.length===1&&!oldRef[0][0].includes(marker),'shell-cache-drift');
 const nextShell=once(shell,oldRef[0][0],oldRef[0][0]+'-'+marker);
 // The existing shell is the sole versioned entrypoint to city2d.js.
 // If another consumer appears, stop rather than returning stale JS.
 for(const [name,a] of assets)if(name!==shellName&&name!==cityName&&/\.(html|js|mjs)$/.test(name)){
  const other=await dec(a.b64);
  check(![...other.matchAll(cachePattern)].length,'additional-city-consumer:'+name);
 }
 const changed=[],next=new Map(parts);let main=oldMain;
 for(const [name,before,after] of [[cityName,city,nextCity],[shellName,shell,nextShell]]){
   const a=assets.get(name),b64=await enc(after),slot='"'+name+'":"'+b64+'"';
   check(await dec(b64)===after,'gzip-roundtrip');
   main=once(main,a.slot,slot);
   changed.push({name,beforeSlot:a.slot,afterSlot:slot,oldSha:await sha(before),newSha:await sha(after)});
 }
 next.set('worker.js',main);
 const inverse=await undoExpansionFinder(next,changed);
 check([...parts].every(([name,body])=>inverse.get(name)===body),'inverse-package-drift');
 const candidateAssets=new Map([...main.matchAll(pat)].map(m=>[m[1],m[2]]));
 check(candidateAssets.size===assets.size&&[...assets].every(([name,a])=>name===cityName||name===shellName||candidateAssets.get(name)===a.b64),'unexpected-asset-change');
 return {next,changed,proof:{mother:expected.mainSha,candidate:await sha(main),inverse:await sha(inverse.get('worker.js')),changed:changed.map(({name,oldSha,newSha})=>({name,oldSha,newSha})),unchangedAssets:assets.size-2,unchangedModules:parts.size-1,oldAnchors:233,physicalFinderRows:20,formalRegistrations:0}};
}
export async function undoExpansionFinder(next,changed){
 const original=new Map(next);let main=next.get('worker.js');
 for(const c of [...changed].reverse())main=once(main,c.afterSlot,c.beforeSlot);
 original.set('worker.js',main);return original;
}
