import test from 'node:test';
import assert from 'node:assert/strict';
import {mapChannel,start,stop,status} from '../fixtures/map-channel.mjs';
import {sharedBrowser,refresh} from '../fixtures/browser.mjs';
test('actual map keeps HTTP confirmations, switches after a complete snapshot and fully falls back',
 {skip:process.env.XLRT_REAL!=='1',timeout:90000},async t=>{
 const adapter=mapChannel();
 const rig=await sharedBrowser(adapter);t.after(()=>rig.close());
 const a=await rig.open(0),b=await rig.open(1);
 await Promise.all([refresh(a),refresh(b)]);
 assert.equal(adapter.counts.opens,0);
 for(const page of [a,b])await page.waitForFunction(()=>window.__rt.status().legacy===1);
 const footing=await Promise.all([status(a),status(b)]);
 await start(a,'shadow');await start(b);
 await a.waitForFunction(()=>window.__rt.client.views.size===1);
 assert.equal((await status(a)).state,'shadow');assert.deepEqual((await status(a)).log,[]);
 await start(a);
 for(const page of [a,b]){
  await page.waitForFunction(()=>window.__rt.status().state==='live'&&window.__rt.status().count===1);
  await refresh(page);
  const q=await status(page);assert.equal(q.fresh,true);
  assert.equal(q.confirmed,footing[page===a?0:1].confirmed);
  const frames=await page.evaluate(()=>window.__xlrt.count);
  await page.waitForFunction(n=>window.__xlrt.count>n,frames);
 }
 const live=await Promise.all([status(a),status(b)]);
 const {r,c}=adapter.channels.get(0);r.close(c,'offline');
 await a.waitForFunction(()=>window.__rt.log.includes('legacy'));
 await a.waitForFunction(()=>window.__rt.client.state==='live');
 assert.equal(adapter.counts.opens,4);
 await Promise.all([stop(a),stop(b)]);
 await a.waitForTimeout(450);
 const before={...adapter.counts};
 await Promise.all([refresh(a),refresh(b)]);await a.waitForTimeout(1550);
 assert.deepEqual(adapter.counts,before);
 for(const page of [a,b]){
  const q=await status(page);
  assert.equal(q.state,'off');assert.equal(q.legacy,1);assert.equal(q.count,1);
  assert.ok(q.log.includes('legacy'));
 }
 assert.ok([...adapter.areas.values()].every(a=>a.members.size===0&&a.connections.size===0));
 assert.deepEqual(rig.faults,[]);
 t.diagnostic(JSON.stringify({live,ws:adapter.counts,after:await status(a)}));
});
