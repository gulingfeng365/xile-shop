// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-dry-credit-shoulder.test.mjs BASELINE_ART_JS
// Original geographic art and walking geometry; compare Canvas command logs.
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
 for(const path of ['site/city2d-art.js','site/city2d-roam.js']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){return path.normalize(path.join(path.dirname(base),spec.split('?')[0]));}
const run=(left,right)=>{
 const global=globalThis.document;
 function capture(module,tile,flat){
  const list=[];let shape=[],attrs={};
  const ctx=new Proxy(attrs,{
   get(o,k){if(k in o)return o[k];
    if(k==='beginPath')return ()=>{shape=[]};
    if(['ellipse','roundRect','rect','lineTo','moveTo','arc','bezierCurveTo','quadraticCurveTo','closePath'].includes(k))
     return (...args)=>{shape.push([k,...args])};
    if(k==='fill'||k==='stroke')return ()=>list.push([k,o.fillStyle,o.strokeStyle,[...shape]]);
    if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});
    if(k==='measureText')return x=>({width:String(x).length*8});
    if(k==='getImageData')return()=>({data:[]});
    return (...args)=>{if(['save','restore','fillRect','translate','rotate','setLineDash','scale','fillText'].includes(k))list.push([k,o.fillStyle,o.strokeStyle,args])};
   }
  });
  globalThis.document={documentElement:{dataset:{nation:'63'}},createElement:()=>({getContext:()=>ctx})};
  module.blockArt(tile,flat);
  return list;
 }
 const r=left("site/city2d-region.js"), g=left("site/city2d-grid.js"), geo=left("site/city2d-geometry.js"), street=left("site/city2d-streets.js");
 const world=left("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const at=(i,j)=>world.at(i*r.width+410,r.originY(j)+230);
 const target=at(9403,11589),reference=at(9403,11594);
 const park=world.at((g.coreX/840+1)*840+420,r.originY(g.coreY/720+1)+343);
 const original=target.stops["road-965626736"];
 if(target.key!==241406684||reference.key!==241510829||target.avenue||reference.avenue||!target.place.walkSide||!reference.place.walkSide||
    target.water||target.lake||reference.water||reference.lake||!park.lake||geo.lakeFooting(park,park.x+420,park.y+343)?.kind!=="deep")throw Error("bad real source fixture");
 let foots=0;
 for(const x of [771])for(let u=x-17;u<=x+17;u+=.5)for(let z=305;z<=325;z+=.5){
  const x=target.x+u,y=target.y+z;
  if(geo.blocker('street',x,y,world,true)||street.pedestrianRoadPlace(world.at(x,y),x,y)==='road')throw Error("not clear existing paved shoulder");
  foots++;
 }
 if(geo.blocker('street',original[0],original[1],world,true))throw Error("original door blocked");
 const eq=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const first=left("site/city2d-art.js"),second=right("site/city2d-art.js"),rows=[];
 try{
  for(const flat of [false,true]){
   const a=capture(first,target,flat),b=capture(second,target,flat),r0=capture(first,reference,flat),r1=capture(second,reference,flat),
    w0=capture(first,park,flat),w1=capture(second,park,flat);
   const mark=c=>c[0]==="fill"&&c[1]==="#68aeaa"&&c[3]?.[0]?.[0]==="ellipse"&&[44,771].includes(c[3][0][1]);
   const water=a.filter(mark).map(c=>c[3][0]);
   if(water.length!==4||!eq(water,r0.filter(mark).map(c=>c[3][0])))throw Error("duplicate not present");
   const result=b.filter(mark).map(c=>c[3][0]);
   if(result.length!==3||result.some(q=>q[1]===771&&q[2]!==589))throw Error("changed other decorative pools");
   const prefix=a.findIndex((c,i)=>!eq(c,b[i]));
   let endA=a.length-1,endB=b.length-1;while(endA>=prefix&&endB>=prefix&&eq(a[endA],b[endB])){endA--;endB--;}
   const oldLocal=a.slice(prefix,endA+1),newLocal=b.slice(prefix,endB+1);
   const disappeared=oldLocal.filter(c=>!newLocal.some(n=>eq(c,n)));
   const gained=newLocal.filter(c=>!oldLocal.some(n=>eq(c,n)));
   if(disappeared.length!==4||gained.length!==11||!eq(r0,r1)||!eq(w0,w1))throw Error(JSON.stringify({disappeared:disappeared.length,gained:gained.length,base:[a.length,b.length]}));
   rows.push({flat,oldFalsePools:water.length,remaining:result.length,removed:disappeared.length,addedPaving:gained.length,neighborCommands:r0.length,realWaterCommands:w0.length});
  }
 }finally{globalThis.document=global}
 return {key:target.key,site:original[2],door:original.slice(0,2),foots,rows};
};
console.log(JSON.stringify(run(await loadArt(true),await loadArt(false))));
