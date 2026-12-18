import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const source=globalThis.__xileWaitOnlySource??(process.env.XILE_TEST_REF?execFileSync('git',['show',process.env.XILE_TEST_REF+':site/city2d.js'],{encoding:'utf8'}):readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'));
const listeners=source.slice(source.indexOf('if(world63OwnerPlay){',source.indexOf('function resumeMainFrame()')),source.indexOf('function revealStreetView()'));
function fixture(overrides={}){
 const callbacks={},events=[];let resolve;
 const ctx={world63OwnerPlay:true,silverRide:null,coastRide:null,passage:null,metro2Busy:false,busWait:null,
  metro:null,metro2Stops:['银杏路','喜乐市政厅'],inMetro:()=>false,near:()=>null,
  addEventListener:(name,fn)=>callbacks[name]=fn,
  society:{refreshOwnerEquipment:force=>{assert.equal(force,true);events.push('GET');return new Promise(r=>resolve=r)}},
  document:{hidden:false,addEventListener:(name,fn)=>callbacks[name]=fn},
  resumeMainFrame:()=>events.push('frame'),...overrides};
 runInNewContext(listeners,ctx);
 return {events,wake:()=>callbacks.visibilitychange(),show:persisted=>callbacks.pageshow({persisted}),ctx,complete:async()=>{resolve?.();for(let n=0;n<5;n++)await Promise.resolve()}};
}
test('foreground waiting bus and actual metro platform each request a fresh read without duplicate in-flight reads',async()=>{
 for(const waiting of [{busWait:{from:'银杏路'}},{metro:{name:'喜乐市政厅'},inMetro:()=>true,near:()=>'service'}]){
  const f=fixture(waiting);f.wake();f.show(true);
  await Promise.resolve();assert.deepEqual(f.events,['frame','frame','GET']);
  await f.complete();f.wake();await Promise.resolve();assert.deepEqual(f.events,['frame','frame','GET','frame','GET']);
 }
});
test('hidden, ordinary load, off-platform and onboard cases do not start a new wait-state request',async()=>{
 const hidden=fixture({busWait:{}});hidden.ctx.document.hidden=true;hidden.wake();hidden.show(true);await Promise.resolve();assert.deepEqual(hidden.events,[]);
 for(const options of [{},{busWait:{},silverRide:{}},{busWait:{},passage:{}},{busWait:{},metro2Busy:true},{metro:{name:'银杏路'},inMetro:()=>true,near:()=>'exit'}]){
  const f=fixture(options);f.show(false);f.wake();await Promise.resolve();assert.deepEqual(f.events,['frame']);
 }
});
