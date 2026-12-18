// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-capital-weather.test.mjs BASELINE_CITY2D_JS
// Two fixed daytime samples and one real neighboring fog control; no browser or production access.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const baseline=readFileSync(process.argv[2],'utf8');
async function loadArt(oldArt){
 const seen=new Map();
 function resolve(name){
  if(seen.has(name))return seen.get(name);
  const source=oldArt&&name==='site/city2d.js'?baseline:readFileSync(new URL('../'+name,import.meta.url),'utf8');
  const m=new SourceTextModule(source,{identifier:name});
  seen.set(name,m);return m;
 }
 for(const path of ['site/city2d-art.js','site/city2d-roam.js','site/city2d-world-calendar.js','development/society/weather.mjs']){
  const m=resolve(path);
  if(m.status==='unlinked')await m.link((specifier,requester)=>resolve(pathFor(requester.identifier,specifier)));
  if(m.status==='linked')await m.evaluate();
 }
 return name=>seen.get(name)?.namespace;
}
function pathFor(base,spec){const name=spec.split('?')[0];return name.startsWith('/')?'site'+name:path.normalize(path.join(path.dirname(base),name));}
const run=(v,base,next,weatherModule)=>{
 const forecast=weatherModule.weatherReport;
 const a=v("site/city2d-art.js"), g=v("site/city2d-grid.js"), r=v("site/city2d-region.js"), cal=v("site/city2d-world-calendar.js");
 const geo=v("site/city2d-geometry.js"), world=v("site/city2d-roam.js").expand(r.region(r.simulate(0)),0,()=>{});
 const f=s=>{const match=s.match(/  if\(!cab&&!indoor\(\)\)\{\n( +const tile=world.at\(x,y\)[\s\S]+?weatherLayer\(ctx,weather\[city\]\?\.sky,t,w,h,d\))\n  \}/g);if(match?.length!==1)throw Error("ambiguous actual draw");return new Function("cab","indoor","world","x","y","coreX","coreY","width","world63OwnerPlay","world63ReadOnly","weatherLayer","ctx","weather","t","w","h","d",match[0]);};
 const old=f(base), updated=f(next);
 const points=[["银杏路原起点",7843240,8347160,0],["石桥邮局公共脚点",7844099,8347480,1],["杏花商街已接天气",7894296,8348944,241531652],["旧银杏湖",7844330,8347680,121],["云埠原有天气",8931076,7698920,222724300]];
 function capture(fn,x,y,tick,{auth=true,indoors=false,cab=false,missing=false}={}){
  const out=[];const ctx={fillStyle:null,save(){},restore(){},setTransform(){},fillRect(){out.push(this.fillStyle)},beginPath(){},moveTo(){},lineTo(){},stroke(){out.push("rain")},createRadialGradient(){return {addColorStop(){}}}};
  const sky=missing?[]:[0,1].map(city=>forecast({tick},city));let used;
  fn(cab,()=>indoors,world,x,y,g.coreX,g.coreY,r.width,auth,false,(ctx,sky,...args)=>{used=sky;a.weatherLayer(ctx,sky,...args)},ctx,sky,250,390,568,1);
  return {used:used??null,draw:out};
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), rows=[];
 for(const [name,x,y,key] of points){
  if(world.at(x,y)?.key!==key)throw Error(name+" differs");
  const lawful=[0,1,241531652,222724300].includes(key);
  if(lawful&&geo.blocker('street',x,y,world,true))throw Error(name+" is blocked");
  for(const tick of [1,13,19]){
   const clock=cal.createWorldSceneClock(), ms=tick*14400000;
   if(!clock.observe({worldMs:ms,motionMs:ms,protocol:'world63-dual-phase-v1',revision:1,rate:1.5,paused:false},null,0)||clock.preciseHour(0)!==12||cal.nightLighting(clock.preciseHour(0))!==0)throw Error("not equal verified midday");
   const a=capture(old,x,y,tick),b=capture(updated,x,y,tick);
   if(key<2){const expected=tick===13?["#567a9215"]:[];if(a.used!==null||a.draw.length||b.used!==forecast({tick},0).sky||!same(b.draw,expected))throw Error(name+" painting mismatch");}
   else if(!same(a,b))throw Error(name+" changed");
   for (const opt of [{auth:false},{indoors:true},{cab:true},{missing:true}])if(!same(capture(old,x,y,tick,opt),capture(updated,x,y,tick,opt)))throw Error(name+" negative changed");
   rows.push({name,tick,old:a,new:b});
  }
 }
 return rows;
};
const load=await loadArt(false);
console.log(JSON.stringify(run(load,baseline,readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),load('development/society/weather.mjs')),null,2));
