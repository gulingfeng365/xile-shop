import test from 'node:test';import assert from 'node:assert/strict';
import {createR1260RegisteredDriveTrace as create,createR1260RegisteredDriveTraceHooks as hooks} from './world63-registered-drive-recovery-trace-r1260.mjs';
const o={scope:'a'.repeat(64),cid:'abstract-one',generation:1,revision:2,geometryPin:'b'.repeat(64),titleKey:'abstract-private-title'};
const receipt=(f,ref='c'.repeat(64),identity=o)=>({anchor:{source:'world63-own-registered-drive-path-anchor-v1',anchorRef:ref,...identity,pose:{...f.pose}},acceptedAnchor:{source:'world63-own-registered-drive-anchor-accepted-v1',anchorRef:ref,...identity,frameSeq:f.seq,pose:{...f.pose}}});
const make=capacity=>{const t=create({documentTimeOrigin:1000,...capacity?{capacity}:{}});assert.ok(t.bind(o));return t};
test('exact actual observation, rounded original heartbeat, identity and native old contract',()=>{
 const t=make(),f=t.record(o,{x:10.2,y:20.4,angle:.1234},100);const tk=t.issue(o,{x:10,y:20,angle:.1234});assert.equal(tk.frameSeq,f.seq);assert.ok(!t.accept(o,{frameSeq:f.seq},receipt(f)));assert.ok(!t.accept(o,tk,receipt(f,'c'.repeat(64),{...o,geometryPin:'d'.repeat(64)})));assert.ok(t.accept(o,tk,receipt(f)));assert.equal(t.checkpoint().latestObserved.x,10.2);
 t.record(o,{x:13.5,y:20.4,angle:.134},116.1);t.record(o,{x:16.9,y:21.1,angle:.145},132.8);const p=t.prospective(o,'exact-request');assert.ok(p.ready&&p.prospectiveOnly);assert.equal(p.request.format,'registered-path-raw-frame-v2');assert.deepEqual(p.request.samples.map(x=>[x.durationMs,x.pose.x,x.pose.y]),[[16,14,20],[16,17,21]]);assert.ok(!t.prospective(o,'other-request').ready);assert.equal(t.checkpoint().pending.request.requestId,'exact-request');
});
test('late real owner anchor retains the actual later tail and never acknowledges an unmatched or replaced owner',()=>{
 const t=make(),a=t.record(o,{x:1,y:2,angle:0},11);const one=t.issue(o,a.pose);const b=t.record(o,{x:2,y:2,angle:0},23),two=t.issue(o,b.pose);const c=t.record(o,{x:3,y:2,angle:0},35);
 assert.ok(t.accept(o,two,receipt(b)));assert.ok(!t.accept(o,one,receipt(a)));assert.deepEqual(t.checkpoint().frames.map(x=>x.seq),[b.seq,c.seq]);assert.equal(t.checkpoint().latestObserved.x,3);assert.ok(!t.bind({...o,titleKey:'different'}));assert.equal(t.record({...o,generation:2},c.pose,50),null);
});
test('never fabricate timestamps or drop a missing prefix, retain latest physical fractional point',()=>{
 const t=make(),f=t.record(o,{x:1,y:2,angle:0},100.1),tk=t.issue(o,f.pose);assert.ok(t.accept(o,tk,receipt(f)));
 assert.equal(t.record(o,{x:2.2,y:2,angle:0},100.7),null);assert.ok(t.checkpoint().truncated);assert.equal(t.checkpoint().latestObserved.x,2.2);assert.ok(!t.prospective(o,'no-fake').ready);const g=t.record(o,{x:3.1,y:2,angle:0},116),tg=t.issue(o,g.pose);assert.ok(t.accept(o,tg,receipt(g,'d'.repeat(64))));assert.equal(t.checkpoint().truncated,false);assert.equal(t.checkpoint().frames.length,1);
});
test('original short window uses only complete leading actual frames; unresolved response preserves the stable prefix and later observations',()=>{
 const t=make(),f=t.record(o,{x:1,y:2,angle:0},0),tk=t.issue(o,f.pose);t.accept(o,tk,receipt(f));for(let i=1;i<=300;i++)t.record(o,{x:i+1,y:2,angle:0},i*20);
 const p=t.prospective(o,'same-prefix');assert.ok(p.ready);assert.equal(p.request.samples.length,100);assert.equal(p.remainingFrames,200);assert.equal(p.request.samples.at(-1).pose.x,101);assert.equal(t.checkpoint().latestObserved.x,301);const last=t.checkpoint().latest,latest=t.issue(o,last.pose);assert.ok(!t.accept(o,latest,receipt(last,'d'.repeat(64))));assert.equal(t.checkpoint().pending.request.requestId,'same-prefix');
});
test('bounded overflow retains prior proof and actual latest physical pose, cannot submit made-up continuity',()=>{
 const t=make(256),f=t.record(o,{x:1,y:2,angle:0},1);t.accept(o,t.issue(o,f.pose),receipt(f));for(let i=2;i<260;i++)t.record(o,{x:i+.2,y:2,angle:0},i*10);const s=t.checkpoint();assert.ok(s.truncated&&s.frames.length===256);assert.equal(s.latestObserved.x,259.2);assert.ok(!t.prospective(o,'no-fake').ready);const tk=t.issue(o,s.latest.pose);assert.ok(t.accept(o,tk,receipt(s.latest,'d'.repeat(64))));assert.equal(t.checkpoint().frames.length,1);assert.ok(!t.checkpoint().truncated);
});

test('future private hook accepts only actual captured sample and same-scope original receipt; no request is sent',()=>{
 const h=hooks({documentTimeOrigin:2000});const f=h.observe(o,{x:12.3,y:17.7,angle:.1234},11);assert.equal(h.issue({room:'street',vehicle:true,parkingDriving:false,x:12,y:18,angle:.1234},o.scope),null);
 const token=h.issue({room:'street',vehicle:true,parkingDriving:true,x:12,y:18,angle:.1234},o.scope);assert.equal(token.frameSeq,f.seq);assert.ok(!h.accept(token,receipt(f),'d'.repeat(64)));assert.ok(h.accept(token,receipt(f),o.scope));assert.equal(h.checkpoint().latestObserved.x,12.3);assert.equal(h.checkpoint().accepted.anchor.titleKey,undefined);
});

test('original swept step and regional bounds do not invent intermediate physical points',()=>{
 const t=make(),f=t.record(o,{x:0,y:0,angle:0},0);t.accept(o,t.issue(o,f.pose),receipt(f));t.record(o,{x:41,y:0,angle:0},100);assert.ok(!t.prospective(o,'large-step').ready);assert.equal(t.checkpoint().latestObserved.x,41);
 const u=make(),a=u.record(o,{x:0,y:0,angle:0},0);u.accept(o,u.issue(o,a.pose),receipt(a));for(let i=1;i<=25;i++)u.record(o,{x:i*40,y:0,angle:0},i*50);const p=u.prospective(o,'bounded-envelope');assert.ok(p.ready);assert.equal(p.request.samples.length,18);assert.equal(p.request.samples.at(-1).pose.x,720);assert.equal(u.checkpoint().latestObserved.x,1000);
});
