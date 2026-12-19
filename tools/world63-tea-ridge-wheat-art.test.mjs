// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-tea-ridge-wheat-art.test.mjs BASELINE_ART_JS
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const original=readFileSync(process.argv[2],'utf8');
async function load(old){
 const cache=new Map();
 function mod(name){
  if(cache.has(name))return cache.get(name);
  const source=old&&name==='site/city2d-art.js'?original:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});cache.set(name,m);return m;
 }
 for(const name of ['site/city2d-art.js','site/city2d-roam.js']){
  const m=mod(name);
  if(m.status==='unlinked')await m.link((specifier,ref)=>{
    const p=specifier.split('?')[0];return mod(p.startsWith('/')?'site'+p:path.normalize(path.join(path.dirname(ref.identifier),p)));
  });
  if(m.status==='linked')await m.evaluate();
 }
 return name=>cache.get(name)?.namespace;
}
const run=(left,right)=>{
 const r=left("site/city2d-region.js"),w=left("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{}),
 geo=left("site/city2d-geometry.js"),street=left("site/city2d-streets.js");
 const [a,b,c]=[[8340,10879],[8340,10880],[8348,10887]].map(([i,j])=>w.at(i*840+420,r.originY(j)+450));
 const lot=a.lots.find(q=>q.plotId==="road-906468127");
 if(a.key!==226617031||lot?.terrain!=="farmland"||lot.use||a.landscape?.crop!=="小麦"||a.water||!c.water||c.lake)throw Error("wrong current official terrain");
 const [wx,wy]=[c.x+c.water[0],c.y+c.water[1]];
 if(geo.blocker("street",wx,wy,w,true)!=="water")throw Error("genuine water physical state vanished");
 let samples=0;
 for(let x=lot.u-71;x<=lot.u+71;x++)for(let y=lot.v-56;y<=lot.v-13;y++){
  if(geo.blocker('street',a.x+x,a.y+y,w,true)||['road','parking'].includes(street.pedestrianRoadPlace(a,a.x+x,a.y+y)))throw Error("crop would overlay infrastructure");samples++;
 }
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const cap=(m,t,flat)=>{
  const log=[];let attrs={},stack=[];
  const ctx=new Proxy({},{
   get(_,k){if(k in attrs)return attrs[k];
    if(k==="save")return ()=>{stack.push({...attrs});log.push(["save"])};
    if(k==="restore")return ()=>{attrs=stack.pop()??{};log.push(["restore"])};
    if(k==="measureText")return text=>({width:String(text).length*8});
    if(k==="createLinearGradient"||k==="createRadialGradient")return ()=>({addColorStop(){}});
    return (...args)=>log.push([k,attrs.fillStyle??null,args]);
   },set(_,k,v){attrs[k]=v;return true}
  });
  const d=globalThis.document;globalThis.document={documentElement:{dataset:{nation:'63'}},createElement:()=>({getContext:()=>ctx})};
  try{m.blockArt(t,flat)}finally{globalThis.document=d}
  return log;
 };
 const original=left("site/city2d-art.js"),change=right("site/city2d-art.js");
 return [false,true].map(flat=>{
  const old=cap(original,a,flat),next=cap(change,a,flat);
  const start=old.findIndex((x,i)=>!same(x,next[i]));let q=old.length-1,z=next.length-1;
  while(q>=start&&z>=start&&same(old[q],next[z])){q--;z--}
  const changed=next.slice(start,z+1), oldSegment=old.slice(start,q+1);
  const color=(s,k)=>s.filter(q=>q[0]==='fill'&&q[1]===k).length;
  if(start<0||color(changed,'#b07e49')!==6||color(oldSegment,'#357250')!==40||
    !same(cap(original,b,flat),cap(change,b,flat))||!same(cap(original,c,flat),cap(change,c,flat)))throw Error(JSON.stringify({start,q,z,soil:color(changed,'#b07e49'),old:color(oldSegment,'#357250')}));
  return {flat,tile:a.key,parcel:lot.plotId,physicalDrySamples:samples,oldFlowers:color(oldSegment,'#357250'),wheatRows:6,drawCounts:[old.length,next.length],protectedWater:c.key};
 });
};
console.log(JSON.stringify(run(await load(true),await load(false)),null,2));
