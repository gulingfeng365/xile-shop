// Waiting transit only supplies a condition; its listeners are paint-only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const s=globalThis.__xileWaitOnlySource??readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const mapStart=s.indexOf('if(world63OwnerPlay){',s.indexOf('function resumeMainFrame()'));
const mapEnd=s.indexOf('function revealStreetView()',mapStart);
const section=s.slice(mapStart,mapEnd);
function fixture(overrides={}){
 const handlers={},events=[];
 const ctx={world63OwnerPlay:true,
  document:{hidden:false,addEventListener:(k,f)=>handlers[k]=f},addEventListener:(k,f)=>handlers[k]=f,
  inMetro:()=>false,near:()=>null,silverRide:null,busWait:null,coastRide:null,metro2Busy:false,
  passage:null,metro:null,metro2Stops:['银杏路','喜乐市政厅'],resumeMainFrame:()=>events.push('paint'),...overrides};
 runInNewContext(section,ctx);
 return {events,ctx,wake:()=>handlers.visibilitychange(),show:persisted=>handlers.pageshow({persisted}),
  atWait:()=>typeof ctx.waitingTransitNeedsRead==='function'&&ctx.waitingTransitNeedsRead()};
}
test('actual bus wait and metro service platform report eligible; their wake only paints',()=>{
 for(const q of [{busWait:{}},{metro:{name:'喜乐市政厅'},inMetro:()=>true,near:()=>'service'}]){
  const f=fixture(q);assert.equal(f.atWait(),true);f.wake();f.show(true);
  assert.deepEqual(f.events,['paint','paint']);
 }
});
test('nonplatform and existing rides do not claim wait state; hidden/nonpersisted events do not paint',()=>{
 for(const q of [{},{busWait:{},silverRide:{}},{busWait:{},coastRide:{}},{busWait:{},passage:{}},
  {busWait:{},metro2Busy:true},{metro:{name:'银杏路'},inMetro:()=>true,near:()=>'exit'}]){
  const f=fixture(q);assert.equal(f.atWait(),false);f.ctx.document.hidden=true;f.wake();f.show(true);
  f.ctx.document.hidden=false;f.show(false);assert.deepEqual(f.events,[]);
 }
});
