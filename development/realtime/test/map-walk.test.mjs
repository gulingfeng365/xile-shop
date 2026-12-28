import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {walkTrial} from '../fixtures/map-walk.mjs';
import {sharedBrowser,refresh} from '../fixtures/browser.mjs';
import {start,stop} from '../fixtures/map-channel.mjs';
import {time,round,metrics,summarize} from '../fixtures/instrument.mjs';
import {walker,footRules} from '../fixtures/terrain.mjs';

async function compareRoute(page){
 const p=walker('a',160,200),rules=footRules(),points=[],steps=[];
 let current=p;
 for(const [dx,dy,n] of [[1,0,64],[.6,.8,54],[1,0,49],[-1,0,87],[0,-1,47]]){
  for(let i=0;i<n;i++){
   const next=rules.step(current,{dx,dy,run:false},10);
   current={...p,...next};points.push(current);steps.push([dx*1.6,dy*1.6]);
  }
 }
 const path=await page.evaluate(([x,y,d])=>window.__walk.sweep(x,y,d),[p.x,p.y,steps]);
 const errors=path.map(([x,y],i)=>Math.hypot(x-points[i].x,y-points[i].y));
 const result=metrics(errors);
 assert.ok(Math.max(...errors)<1e-4,'server vs original ground '+JSON.stringify(result));return result;
}
async function state(page){
 return page.evaluate(()=>({now:performance.timeOrigin+performance.now(),view:window.__rt.status(),
  pose:[window.__rt.client.self?.x,window.__rt.client.self?.y],actual:[window.__xlrt.view().x,window.__xlrt.view().y],
  pending:window.__walk.walking.local.pending.length,draw:window.__xlrt.last}));
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Calibrate browser and host clocks independently of the injected link.
// Use the narrowest observed round trip as the offset uncertainty bound.
async function calibrate(page){
 let best;
 for(let i=0;i<9;i++){
  const before=time(),stamp=await page.evaluate(()=>performance.timeOrigin+performance.now()),after=time();
  const uncertainty=(after-before)/2;
  if(!best||uncertainty<best.error)best={offset:stamp-(before+after)/2,error:uncertainty};
 }
 return {offset:round(best.offset),error:Math.ceil((best.error+.1)*100)/100};
}
const networks={'normal':[60,0],'150-1':[150,.01],'150-3':[150,.03],'300-1':[300,.01],'300-3':[300,.03]};
const variant=process.env.XLRT_WALK_NETWORK;
if(variant&&!Object.hasOwn(networks,variant))throw Error('unknown link');
const network=variant?{rtt:networks[variant][0],loss:networks[variant][1],jitter:10}:undefined;
test('two isolated renderers meet, stop, reverse and replay the original manual wall route '+(variant||'local'),
 {timeout:100000,skip:process.env.XLRT_REAL!=='1'},async t=>{
 const trial=walkTrial({network});
 t.after(()=>trial.end());
 const rig=await sharedBrowser(trial);t.after(()=>rig.close());
 const pages=[await rig.open(0),await rig.open(1)];
 for(const p of pages)await refresh(p);
 for(const p of pages)await p.waitForFunction(()=>window.__rt.status().legacy===1);
 const route=await compareRoute(pages[0]);
 for(const p of pages)await start(p);
 for(const p of pages)await p.waitForFunction(()=>window.__rt.client?.state==='live'&&window.__rt.client.views.size===1);
 await wait(300);
 const first=await Promise.all(pages.map(state));
 const pulses=[],observations=[];
 const clocks=network?await Promise.all(pages.map(calibrate)):null;
 const settle=network?Math.max(650,network.rtt*4+200):560;
 async function pulse(actor,key,hold){
  const page=pages[actor],peer=pages[1-actor];
  const start=await state(peer);
  const before=await page.evaluate(()=>window.__walk.walkSamples.findLast(q=>q.type==='paint'));
  const at=time();
  await page.keyboard.down(key);await wait(hold);
  await page.keyboard.up(key);
  await wait(settle);
  const finish=await state(peer);
  const local=await page.evaluate(t=>window.__walk.walkSamples.filter(q=>q.at>=t),at);
  const cmd=local.find(q=>q.type==='input'&&(q.dx||q.dy)),stop=local.find(q=>q.type==='input'&&!q.dx&&!q.dy);
  const remote=await peer.evaluate(t=>window.__xlrt.frames.filter(q=>q[0]>=t),at);
  assert.ok(cmd&&stop,'missing press or release '+JSON.stringify({key,actor,count:local.length,start,finish,cmd,stop,errors:rig.faults}));
  const moved=remote.find(q=>q[0]>=cmd.at-(clocks?.[actor].offset??0)+(clocks?.[1-actor].offset??0)&&cmd.dx*(q[1]-start.draw[1])+cmd.dy*(q[2]-start.draw[2])>.5);
  assert.ok(moved,'no remote draw '+JSON.stringify({key,actor,cmd,start,finish,remote:remote.length,errors:rig.faults}));
  assert.ok(before,'no pre-input local draw');
  const feedback=local.find(q=>q.type==='paint'&&before&&Math.hypot(before.x-q.x,before.y-q.y)>.1);
  const sent=trial.events[actor].filter(e=>e.way==='up'&&e.at>=at);
  const elapsed=round(moved[0]-at-(clocks?.[1-actor].offset??0));
  pulses.push({actor,key,holdMs:hold,samples:sent.length,keyboardToSample:round(cmd.at-at),
   keyboardToLocal:feedback?round(feedback.at-at):null,keyboardToPeer:elapsed,inputToPeer:round(moved[0]-cmd.at+(clocks?.[actor].offset??0)-(clocks?.[1-actor].offset??0)),
   stopToServer:round((sent.find(e=>!e.dx&&!e.dy)?.at??NaN)-stop.at)});
  observations.push({start:start.draw.slice(1,3),finish:finish.draw.slice(1,3)});
  assert.ok(sent.some(q=>q.dx||q.dy)&&sent.some(q=>!q.dx&&!q.dy));
 }
 rig.phase('movement');
 for(const i of [0,1])await pulse(i,'ArrowDown',380);
 for(const i of [0,1])await pulse(i,i?'ArrowLeft':'ArrowRight',780);
 for(const i of [0,1])await pulse(i,i?'ArrowRight':'ArrowLeft',780);
 rig.phase('opposite');
 const turn=time();
 await pages[0].keyboard.down('ArrowRight');await wait(260);
 await pages[0].keyboard.up('ArrowRight');await pages[0].keyboard.down('ArrowLeft');await wait(320);
 await pages[0].evaluate(()=>window.dispatchEvent(new Event('blur')));
 await pages[0].keyboard.up('ArrowLeft');await wait(Math.max(settle,650));
 const changed=trial.events[0].filter(q=>q.way==='up'&&q.at>=turn);
 assert.ok(changed.some(q=>q.dx>0)&&changed.some(q=>q.dx<0)&&!changed.at(-1).dx&&!changed.at(-1).dy);
 const last=await Promise.all(pages.map(state));
 const diffs=last.map((s,i)=>round(Math.hypot(s.pose[0]-last[1-i].draw[1],s.pose[1]-last[1-i].draw[2])));
 assert.ok(diffs.every(x=>x<.001),JSON.stringify(diffs));assert.ok(last.every(q=>q.pending===0));
 const intervals=way=>trial.events.flatMap(items=>{
  const list=items.filter(q=>q.way===way);
  return list.flatMap((q,i)=>{
   const prev=list[i-1];if(!prev||q.at-prev.at>400)return [];
   if(way==='up'&&(!q.dx&&!q.dy||prev.dx!==q.dx||prev.dy!==q.dy))return [];
   if(way==='down'&&q.x===prev.x&&q.y===prev.y)return [];
   return [q.at-prev.at];
  });
 });
 const reconnect={};
 if(network){
  const old=trial.channels.get(0),start=time(),before=trial.counts.opens;
  old.r.close(old.c,'offline');
  await pages[0].waitForFunction(()=>window.__rt.log.includes('reset-offline')&&
   window.__rt.client.state==='live'&&window.__rt.client.views.size===1);
  await pages[1].waitForFunction(()=>window.__rt.client.state==='live'&&window.__rt.client.views.size===1);
  const fresh=trial.channels.get(0);
  assert.ok(fresh.c!==old.c&&fresh.c.generation!==old.c.generation&&fresh.c.actor.alias===old.c.actor.alias);
  assert.equal(old.r.check(old.c,time()),false);assert.equal(fresh.r.members.size,2);
  reconnect.elapsed=round(time()-start);reconnect.opens=trial.counts.opens-before;
  reconnect.pending=await pages[0].evaluate(()=>window.__walk.walking.local.pending.length);
  assert.equal(reconnect.pending,0);
 }
 const report={environment:'Two Chromium contexts, Playwright WebSocket route to local in-memory region, R849 loopback HTTP. No injected network delay. Milliseconds, same host timeOrigin + performance.now().',
  routeMaxDifference:route,pulses,observations,connection:trial.counts,heldInputMs:metrics(intervals('up')),
  changedPositionDeliveryMs:metrics(intervals('down')),keyboardToPeerMs:metrics(pulses.map(p=>p.keyboardToPeer)),
  poseErrorAfterStop:diffs,pending:last.map(p=>p.pending),faults:rig.faults};
 if(network){
  Object.assign(report,{environment:'Two Chromium contexts on the local original play fixture, ordered injected WS delay and retransmission. No public network. Time in ms.',
   network,counters:trial.counters,clocks,reconnect,browser:rig.version,
   originalPresence:summarize(rig.stats.rows),build:rig.traces.map(({owner,sha256,bytes,assetCount,entry,city,online})=>
    ({owner,sha256,bytes,assetCount,entry,city,online})),
   inputToPeerMs:metrics(pulses.map(p=>p.inputToPeer)),localMs:metrics(pulses.map(p=>p.keyboardToLocal).filter(Number.isFinite))});
  assert.ok(report.inputToPeerMs.count===6&&report.localMs.count===6);
  report.frameGaps=await Promise.all(pages.map(page=>page.evaluate(()=>{
   const a=window.__walk.walkSamples.filter(p=>p.type==='paint');
   return a.slice(1).map((p,i)=>p.at-a[i].at);
  }).then(metrics)));
 }
 t.diagnostic(JSON.stringify({report,actors:first.map(q=>q.actual)}));
 assert.deepEqual(rig.faults,[]);
 if(process.env.XLRT_RECORD==='1')writeFileSync(new URL('../evidence/'+(network?'s5-map-'+variant:'s2-map')+'.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
 for(const p of pages)await stop(p);
});
