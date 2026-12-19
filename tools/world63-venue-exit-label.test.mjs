// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-venue-exit-label.test.mjs BASELINE_CITY2D_JS
// Existing public entrances and the original elevator/exit handling labels; no auth or production data.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const baseline=readFileSync(process.argv[2],'utf8');
async function loadArt(oldArt){
 const seen=new Map();
 function resolve(name){
  if(seen.has(name))return seen.get(name);
  const source=oldArt&&name==='site/city2d-art.js'?baseline:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});
  seen.set(name,m);return m;
 }
 for(const path of ['site/city2d-cities.js','site/city2d-roam.js','site/city2d-geometry.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(v,old,next)=>{
 const r=v("site/city2d-region.js"), world=v("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const geo=v("site/city2d-geometry.js"),{cityNames}=v("site/city2d-cities.js");
 const find=s=>s.match(/else if\(k==='exit'\)\{\s+const origin=officialRentalExit\(\);[\s\S]*?(?=\n  \}\n  else if\(residents\[k\]\))/)?.[0];
 const marker=s=>s.split("\n").find(l=>l.includes("$('pin').textContent=indoor()&&!inStore()"));
 const compile=s=>{const h=find(s),pin=marker(s);if(!h||!pin)throw Error("actual exit chain not found");
  return Function("world","cityNames","column","row","door","point","originPreference","world63OwnerPlay","names",`
   let x=420,y=490,locationId=door,officialHomeBuild={},rentalEntryFoot={},roomArt={},notifications=[],resets=0;
   const street={[door]:point},locNames=names,here=()=>locationId,floor=1,indoor=()=>locationId!=='street',inStore=()=>false;
   const pin={},$=()=>pin,tell=msg=>notifications.push(msg),officialRentalExit=()=>originPreference,companyList=[];
   const canvas={dataset:{floor:1}},destinations=()=>resets++;
   function execute(k){if(false){} ${h}\n  }}
   execute('exit');
   if(!indoor()){
    const tile=world.at(x,y),k=Object.entries(tile.stops).find(([id,p])=>Math.hypot(p[0]-x,p[1]-y)<29)?.[0];
    ${pin}
   }
   return {inside:indoor(),x,y,floor:canvas.dataset.floor??null,text:notifications[0],title:pin.textContent??null,resets};
  `);
 };
 const a=compile(old),b=compile(next), rows=[];
 for(const [door,x,y,name,newLabel] of [
  ["district-1-0",8931086,7699320,"云埠市市政厅","已回到云埠市。"],
  ["road-1096601895",8403990,9476440,"锦田渡口绣坊","已回到锦田渡口 · 锦田旧巷。"],
  ["road-890730573",8932356.5,7697160,"潮生公馆","已回到潮生渔市 · 潮生西路。"],
  ["plot-ginkgo-006",7844110,8347480,"石桥邮局","已回到石桥邮局门前。"]]){
  const tile=world.at(x,y);const doorPoint=tile.stops[door];if(doorPoint?.[2]!==name||doorPoint[0]!==x||doorPoint[1]!==y||geo.blocker('street',x,y,world,true))throw Error("not original venue "+door);
  const names={street:"银杏路",[door]:name},args=[world,cityNames,r.column,r.row,door,doorPoint];
  const l=a(...args,undefined,true,names), rr=b(...args,undefined,true,names);
  if(door==="plot-ginkgo-006"&&b(world,cityNames,r.column,r.row,door,[x,y],undefined,true,names).text!=="已回到街道。")throw Error("unknown location gained a name");
  if(l.title!==name||l.text!=="回到银杏路。"||rr.text!==newLabel||JSON.stringify({...rr,text:l.text})!==JSON.stringify(l))throw Error(JSON.stringify({l,rr}));
  for(const [origin,owner] of [[null,true],[doorPoint,true],[undefined,false]])if(JSON.stringify(a(...args,origin,owner,names))!==JSON.stringify(b(...args,origin,owner,names)))throw Error("established branch changed "+door);
  rows.push({door,point:[x,y],top:rr.title,old:l.text,new:rr.text,resets:rr.resets});
 }
 return rows;
};
console.log(JSON.stringify(run(await loadArt(false),baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8')),null,2));
