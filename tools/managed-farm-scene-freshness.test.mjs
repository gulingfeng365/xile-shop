import test from 'node:test';
import assert from 'node:assert/strict';
import {neighborhood} from '../site/city2d-online.js';
import {farmCropStage} from '../site/city2d-farm-visual.js';

test('an overdue, rejected or far-away crop observation disappears rather than advancing locally',async t=>{
 const restore=new Map(),replace=(name,value)=>{
  restore.set(name,Object.getOwnPropertyDescriptor(globalThis,name));
  Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
 };
 const doc=new EventTarget();doc.hidden=false;doc.getElementById=()=>null;
 const position={room:'street',x:0,y:0},base={nearby:[],paused:false};
 let now=0,fail=false,worldMs=0;
 replace('document',doc);replace('addEventListener',()=>{});replace('setInterval',()=>0);
 replace('performance',{now:()=>now});
 replace('fetch',async()=>fail?Response.json({}, {status:503}):
  Response.json({...base,farmCrop:{source:'managed-paid-sow',site:'plot-ginkgo-1440',worldMs,paused:false,
   plot:{startedAt:0,readyAt:720000}}}));
 t.after(()=>{for(const [name,desc] of restore){if(desc)Object.defineProperty(globalThis,name,desc);else delete globalThis[name]}});
 const online=neighborhood(()=>({...position}),()=>true,undefined,undefined,p=>p.room==='street'&&p.x===0);
 await online.refresh();
 assert.equal(farmCropStage(online.farmCrop('street')),'sprout');
 now=3499;assert.equal(farmCropStage(online.farmCrop('street')),'sprout');
 now=3501;assert.equal(online.farmCrop('street'),null);
 worldMs=240000;
 await online.refresh();
 assert.equal(farmCropStage(online.farmCrop('street')),'green');
 position.x=720;assert.equal(online.farmCrop('street'),null);
 position.x=0;worldMs=720000;
 await online.refresh();assert.equal(farmCropStage(online.farmCrop('street')),'ripe');
 fail=true;await online.refresh();assert.equal(online.farmCrop('street'),null);
});
