// CITY_NATIONAL=1 node --experimental-vm-modules tools/world63-street-lamp-lens.test.mjs BASELINE_CITY2D_JS BASELINE_CITY2D_STREETS
// Real nationwide source fixtures, synthetic clock timestamps, and recorded Canvas commands. Not a screenshot.
import {readFileSync} from 'node:fs';
import {SourceTextModule} from 'node:vm';
import {posix as path} from 'node:path';
process.env.CITY_NATIONAL='1';
const original=readFileSync(process.argv[2],'utf8'),candidate=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const originalStreets=readFileSync(process.argv[3],'utf8');
async function load(streets){
 const modules=new Map();
 function moduleAt(name){
  if(!modules.has(name))modules.set(name,new SourceTextModule(name==='site/city2d-streets.js'&&streets?streets:readFileSync(new URL('../'+name,import.meta.url),'utf8'),{identifier:name}));
  return modules.get(name);
 }
 for(const name of ['city2d-roam.js','city2d-streets.js','city2d-world-calendar.js','city2d-visual-return.js']){
  const module=moduleAt('site/'+name);
  if(module.status==='unlinked')await module.link((specifier,requester)=>{
   const clean=specifier.split('?')[0];
   return moduleAt(clean.startsWith('/')?'site'+clean:path.normalize(path.join(path.dirname(requester.identifier),clean)));
  });
  if(module.status==='linked')await module.evaluate();
 }
 return name=>modules.get(name)?.namespace;
}
const run=(v,origPainter,candidatePainter,readiness,old,next)=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const h0=old.split('\n').find(x=>x.includes("const sceneHour=hour(),nightMix=lighting()"));
 const h1=next.slice(next.indexOf(h0),next.indexOf("\n  if(world63OwnerPlay)canvas.dataset.worldHour",next.indexOf(h0)));
 const sampleLens=Function("world63OwnerPlay","world63ReadOnly","hour","lighting",h1+";return streetLampLens");
 const lens=(mix,owner,readOnly,hour,lighting)=>sampleLens(owner,readOnly,hour,lighting);
 const reg=v('site/city2d-region.js'),world=v('site/city2d-roam.js').expand(reg.region(reg.simulate(0)),0,()=>{});
 const {createWorldSceneClock,nightLighting}=v('site/city2d-world-calendar.js');
 const tiles=[[7843240,8347160,0],[7894319,8349060,241552481],[8931086,7699320,222745129]].map(([x,y,id])=>{
  const t=world.at(x,y);assert(t.key===id&&t.streetLights.length>=2,"real lamp tile");return t
 });
 function paint(draw,t,p,night,color){
  const cmds=[];const c={set fillStyle(value){cmds.push(["fillStyle",value])}};
  for(const k of ['save','translate','restore','beginPath','moveTo','quadraticCurveTo','lineTo','stroke','fillRect'])c[k]=(...v)=>cmds.push([k,...v]);
  draw(c,p,t.x+p.x,t.y+p.y,night,color);return cmds;
 }
 const color=s=>s.startsWith('#')?s.slice(1).match(/../g).map(v=>parseInt(v,16)):s.match(/\d+/g).map(Number);
 const delta=(a,b)=>Math.max(...color(a).map((x,i)=>Math.abs(x-color(b)[i])));
 const at=1000, make=worldMs=>({worldMs,paused:false,rate:1.5,protocol:'world63-dual-phase-v1',motionMs:1,revision:26});
 const out=[];
 for(const [name,worldMs] of [['dusk',Date.UTC(2032,0,1,10,44,59,976)],['dawn',Date.UTC(2032,0,1,21,44,59,976)]]){
  const clock=createWorldSceneClock();assert(clock.observe(make(worldMs),null,at),'public sample');
  const samples=[0,16,32].map(t=>{const h=clock.preciseHour(at+t),mix=nightLighting(h);const read=lens(mix,true,false,()=>Math.floor(h),()=>mix);return {h,mix,old:mix>=.5?'#ffd984':'#e8d7aa',read,veilAlpha:mix*140/255}});
  for(const tile of tiles)for(const p of tile.streetLights)for(const sample of samples){
   const base=paint(origPainter,tile,p,sample.mix>=.5),cand=paint(candidatePainter,tile,p,sample.mix>=.5,sample.read);
   const i=base.length-3;assert(base[i][0]==="fillStyle"&&cand[i][0]==="fillStyle","lamp lens only");
   assert(JSON.stringify(base.filter((_,j)=>j!==i))===JSON.stringify(cand.filter((_,j)=>j!==i)),"same 3px lens rectangle and all drawing instructions");
   assert(JSON.stringify(base)===JSON.stringify(paint(candidatePainter,tile,p,sample.mix>=.5,lens(sample.mix,false,false,()=>0,()=>sample.mix))),"old preview byte-identical");
  }
  const jumpOld=Math.max(...samples.slice(1).map((s,i)=>delta(s.old,samples[i].old))), jumpNew=Math.max(...samples.slice(1).map((s,i)=>delta(s.read,samples[i].read)));
  assert(jumpOld===38&&jumpNew<=1,"only hard lens color threshold removed");
  out.push({name,jumpOld,jumpNew,samples});
 }
 const publicScope='f'.repeat(64),clock=createWorldSceneClock();
 assert(readiness({painted:false,clockReady:clock.ready(),pending:true,scope:null,locked:false})==='waiting',"cold map hidden");
 clock.observe(make(Date.UTC(2032,0,1,12)),null,at);
 const coldTint=nightLighting(clock.preciseHour(at));
 assert(readiness({painted:false,clockReady:clock.ready(),pending:false,scope:publicScope,locked:false})==='ready'&&coldTint===1,"first authorised time is night unchanged");
 assert(color(lens(coldTint,true,false,()=>20,()=>coldTint)).join()==="255,217,132","first real night, no artificial dawn");
 const reentry=createWorldSceneClock();reentry.observe(make(Date.UTC(2032,0,1,10)),null,at);
 const h0Before=nightLighting(reentry.preciseHour(at)),h1After=nightLighting(reentry.preciseHour(at+7200000));
 assert(h0Before===0&&h1After===1,"background elapsed time unchanged; no replay");
 return {tiles:tiles.map(t=>[t.key,t.streetLights.length]),out,coldTint,backgroundVisualJumpStillPossible:[h0Before,h1After]}
};
const a=await load(originalStreets),b=await load();
console.log(JSON.stringify(run(a,a('site/city2d-streets.js').drawStreetLight,b('site/city2d-streets.js').drawStreetLight,b('site/city2d-visual-return.js').streetReentryStatus,original,candidate),null,2));
