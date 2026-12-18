// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-harbor-tram-marks.test.mjs BASELINE_BOULEVARD_JS
// Existing public door approaches and original Canvas command order (no browser/production).
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const baseline=readFileSync(process.argv[2],'utf8');
async function loadArt(oldArt){
 const seen=new Map();
 function resolve(name){
  if(seen.has(name))return seen.get(name);
  const source=oldArt&&name==='site/city2d-boulevard.js'?baseline:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});
  seen.set(name,m);return m;
 }
 for(const path of ['site/city2d-boulevard.js','site/city2d-roam.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(a,b)=>{
 const r=a("site/city2d-region.js"), w=a("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const geo=a("site/city2d-geometry.js"),street=a("site/city2d-streets.js"),old=a("site/city2d-boulevard.js"),next=b("site/city2d-boulevard.js");
 const rows=[],same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const scenes=[
  [8930676,7695464,222640983,"road-890563933","临港路"],
  [8933196,7695464,222640986,"road-890563945","航运大厦"],
  [7896900,8349064,241552485,null,null],
  [8931188,7695461,222640984,null,null],
 ];
 function capture(m,tile,rotated){
  const log=[],o={orbit:rotated?Math.PI/4:0};
  const c=new Proxy(o,{get(t,k){return k in t?t[k]:(...q)=>log.push([k,...q])},set(t,k,v){t[k]=v;log.push(["style",k,v]);return true}});
  if(rotated)m.trackScene(c,tile,1000,0,[],[0,2]);else m.boulevard(c,tile);
  return log;
 }
 for(const [x,y,key,doorId,name] of scenes){
  const tile=w.at(x,y);
  if(tile?.key!==key||!tile.avenue)throw Error('wrong original tile '+JSON.stringify([x,y,tile?.key,tile?.area]));
  let steps=0;
  if(name){
   const door=tile.stops[doorId],tram=tile.stops['tram-'+key];
   if(door[0]!==x||door[1]!==y||tile.avenue.station?.name!==name||tram[3]!=='在'+name+'乘电车')throw Error('original interaction mismatches '+name);
   const path=[[x,y],[tram[0],y],tram];
   for(let n=1;n<path.length;n++){
    const [x,y]=path[n-1],[u,v]=path[n],d=Math.hypot(u-x,v-y);
    for(let k=0;k<=Math.ceil(d*2);k++){
     const f=k/Math.ceil(d*2),p=x+f*(u-x),q=y+f*(v-y);
     if(geo.blocker('street',p,q,w,true)||street.pedestrianRoadPlace(w.at(p,q),p,q)==='road')throw Error('not a public walk '+[name,p,q]);
     steps++;
    }
   }
  }
  for(const rotated of [false,true]){
   const a=capture(old,tile,rotated),b=capture(next,tile,rotated);
   const diff=a.flatMap((c,i)=>same(c,b[i])?[]:[[c,b[i]]]);
   if(a.length!==b.length)throw Error('draw count changed '+key);
   if(name?!same(diff,[[["fillText","T · 电车",560,184],["fillText","T · "+name,560,184,63]]]):diff.length)throw Error(JSON.stringify(diff.slice(0,3)));
   rows.push({key,rotated,doorId,name,steps,drawCalls:a.length,diff});
  }
 }
 return rows;
};
console.log(JSON.stringify(run(await loadArt(true),await loadArt(false)),null,2));
