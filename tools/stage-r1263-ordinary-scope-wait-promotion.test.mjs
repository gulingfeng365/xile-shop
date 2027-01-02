import fs from 'node:fs';import zlib from 'node:zlib';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {stageR1263ScopeWaitPromotion} from './stage-r1263-ordinary-scope-wait-promotion.mjs';
const entry=fs.readFileSync(process.argv[2],'utf8');
function slot(n){const k=JSON.stringify('/'+n)+':"',i=entry.indexOf(k);assert.ok(i>=0&&i===entry.lastIndexOf(k));const a=i+k.length;return zlib.gunzipSync(Buffer.from(entry.slice(a,entry.indexOf('"',a)),'base64')).toString()}
const original=slot('city2d.js'),candidate=stageR1263ScopeWaitPromotion(original);
const readSource=slot('city2d-rebuild-scope-read.js').replace(/^export /gm,'');
const extract=s=>s.slice(s.indexOf('function reviewedScopeFrame('),s.indexOf('function pauseReviewedFrontage('));
function fixture(city){
 const source=`${readSource}
 let reviewedScopeWait=null,reviewedScopeDenied=false,reviewedScopeEpoch=null,lastAutoNavAdvance=null,last=0,throttle=0,yawRate=0,path=[],nav='',mapEntryPainted=true,reviewedFrontageHold=false,registeredFootMode=false;
 const known='a'.repeat(64),other='b'.repeat(64),f={state:'transient',scope:known,rejected:false,epoch:1,local:false,foot:true,scene:false,arrival:false,ready:true,frames:0,clears:0,holds:0};
 const attrs=()=>{const a=new Map();return {hasAttribute:k=>a.has(k),getAttribute:k=>a.get(k)??null,setAttribute:(k,v)=>a.set(k,v),removeAttribute:k=>a.delete(k)}};
 const body=attrs(),canvas={parentElement:attrs()},load=attrs(),note={dataset:{},textContent:''};
 load.setAttribute('hidden','');
 const document={body},$=id=>id==='world63LoadingText'?note:load;
 const session={scope:known,localMovementAllowed:()=>f.local,nativeArrivalNotice:()=>f.arrival?{}:null,fault:()=>false};
 const rebuilt={session},society={visualReturnScope:()=>f.scope,mapScopeReadState:()=>f.state,mapScopeReadEpoch:()=>f.epoch,sessionRejected:()=>f.rejected};
 const reviewedGroundWalk=()=>f.foot,reviewedSceneReader=()=>f.scene?()=>{}:null,pendingWalkVisible=()=>false;
 const pendingLocalFootFrame=()=>{if(!f.local||!f.foot||!f.ready)return false;f.frames++;return true};
 const clearInput=()=>f.clears++,holdRebuildFrame=()=>f.holds++,queueMainFrame=()=>{};
 ${extract(city)}
 return {f,body,canvas,load,note,step:t=>reviewedScopeFrame(t),setFrontage:v=>reviewedFrontageHold=v,setRegistered:v=>registeredFootMode=v,waiting:()=>reviewedScopeWait,other};
 `;
 return new Function(source)()
}
// The existing source keeps the start-of-wait localFoot=false latch even
// when the same original owner later allows the ordinary local frame.
const old=fixture(original);old.step(1);old.f.local=true;old.step(2);assert.equal(old.f.frames,0);assert.equal(old.f.clears,2);assert.ok(old.body.hasAttribute('data-world63-map-loading'));
const a=fixture(candidate.city);a.step(1);assert.equal(a.f.clears,1);a.f.local=true;a.step(2);assert.equal(a.f.frames,1);assert.equal(a.f.clears,1);assert.equal(a.waiting().localFoot,true);assert.equal(a.waiting().owns,false);assert.ok(!a.body.hasAttribute('data-world63-map-loading'));assert.equal(a.canvas.parentElement.getAttribute('aria-busy'),null);assert.ok(a.load.hasAttribute('hidden'));a.step(3);assert.equal(a.f.frames,2);
a.f.state='confirmed';assert.equal(a.step(4),false);assert.equal(a.f.clears,1);
let negatives=0;
for(const mutate of [q=>q.f.local=false,q=>q.f.foot=false,q=>q.f.scene=true,q=>q.f.arrival=true,q=>q.f.ready=false,q=>q.setFrontage(true),q=>q.setRegistered(true)]){
 const q=fixture(candidate.city);q.step(1);q.f.local=true;mutate(q);q.step(2);assert.equal(q.f.frames,0);assert.ok(q.body.hasAttribute('data-world63-map-loading'));negatives++;
}
for(const mutate of [q=>q.f.rejected=true,q=>q.f.scope=q.other,q=>q.f.state='unavailable']){
 const q=fixture(candidate.city);q.step(1);q.f.local=true;mutate(q);q.step(2);assert.equal(q.f.frames,0);assert.equal(q.f.holds,1);negatives++;
}
// An unrelated loading owner must never be removed.
const b=fixture(candidate.city);b.body.setAttribute('data-world63-map-loading','');b.note.dataset.waiting='other';b.step(1);b.f.local=true;b.step(2);assert.equal(b.f.frames,1);assert.ok(b.body.hasAttribute('data-world63-map-loading'));assert.equal(b.note.dataset.waiting,'other');negatives++;
// Another owner changed the marker while our wait was active: leave it alone.
const c=fixture(candidate.city);c.step(1);c.note.dataset.waiting='other';c.f.local=true;c.step(2);assert.equal(c.f.frames,1);assert.ok(c.body.hasAttribute('data-world63-map-loading'));assert.equal(c.note.dataset.waiting,'other');negatives++;
// After successful promotion, every original/current eligibility guard is
// evaluated again on each later frame. Demote and then re-promote only
// when the original owner and frame become eligible again.
for(const [block,restore] of [
 [q=>q.f.local=false,q=>q.f.local=true],
 [q=>q.f.foot=false,q=>q.f.foot=true],
 [q=>q.f.scene=true,q=>q.f.scene=false],
 [q=>q.f.arrival=true,q=>q.f.arrival=false],
 [q=>q.f.ready=false,q=>q.f.ready=true],
 [q=>q.setFrontage(true),q=>q.setFrontage(false)],
 [q=>q.setRegistered(true),q=>q.setRegistered(false)]
]){
 const q=fixture(candidate.city);q.step(1);q.f.local=true;q.step(2);assert.equal(q.f.frames,1);assert.equal(q.waiting().promoted,true);
 block(q);q.step(3);assert.equal(q.f.frames,1);assert.equal(q.waiting().promoted,false);assert.equal(q.waiting().localFoot,false);
 if(!q.f.scene)assert.ok(q.body.hasAttribute('data-world63-map-loading'));else assert.ok(!q.body.hasAttribute('data-world63-map-loading'));
 restore(q);q.step(4);assert.equal(q.f.frames,2);assert.equal(q.waiting().promoted,true);assert.ok(!q.body.hasAttribute('data-world63-map-loading'));negatives++;
}
// After promotion, a separate owner can take the loading surface.
// Demotion and retry cannot overwrite or release it.
const d=fixture(candidate.city);d.step(1);d.f.local=true;d.step(2);d.body.setAttribute('data-world63-map-loading','');d.note.dataset.waiting='other';d.canvas.parentElement.setAttribute('aria-busy','other');
d.f.local=false;d.step(3);assert.equal(d.f.frames,1);assert.equal(d.note.dataset.waiting,'other');assert.equal(d.canvas.parentElement.getAttribute('aria-busy'),'other');d.f.local=true;d.step(4);assert.equal(d.f.frames,2);assert.ok(d.body.hasAttribute('data-world63-map-loading'));assert.equal(d.note.dataset.waiting,'other');negatives++;
// Genuine scope rejection after promotion still reaches the original denial.
const e=fixture(candidate.city);e.step(1);e.f.local=true;e.step(2);e.f.scope=e.other;e.step(3);assert.equal(e.f.frames,1);assert.equal(e.f.holds,1);negatives++;
// A promoted frame demotes into a scene reader. That reader ends
// while the original ordinary owner still denies movement. Every already
// promoted wait must refresh scenePending, clear blocked input and reacquire
// only its own temporary overlay, then release it if the scene returns.
const g=fixture(candidate.city);g.step(1);g.f.local=true;g.step(2);g.f.scene=true;g.f.local=false;g.step(3);
assert.equal(g.waiting().scenePending,true);assert.ok(!g.body.hasAttribute('data-world63-map-loading'));const blockedClears=g.f.clears;
g.f.scene=false;g.canvas.parentElement.setAttribute('aria-busy','prior');g.step(4);
assert.equal(g.waiting().scenePending,false);assert.equal(g.f.clears,blockedClears+1);assert.ok(g.body.hasAttribute('data-world63-map-loading'));assert.equal(g.canvas.parentElement.getAttribute('aria-busy'),'true');assert.equal(g.f.frames,1);
g.f.scene=true;g.step(5);assert.equal(g.waiting().scenePending,true);assert.ok(!g.body.hasAttribute('data-world63-map-loading'));assert.equal(g.canvas.parentElement.getAttribute('aria-busy'),'prior');
g.f.scene=false;g.step(6);assert.equal(g.waiting().scenePending,false);assert.ok(g.body.hasAttribute('data-world63-map-loading'));g.f.local=true;g.step(7);assert.equal(g.f.frames,2);assert.ok(!g.body.hasAttribute('data-world63-map-loading'));assert.equal(g.canvas.parentElement.getAttribute('aria-busy'),'prior');negatives++;
// Ready while still blocked uses current scenePending=false and original
// exit control; no false local promotion, restore prior aria.
const h=fixture(candidate.city);h.step(1);h.f.local=true;h.step(2);h.f.scene=true;h.f.local=false;h.step(3);h.f.scene=false;h.step(4);const c0=h.f.clears;h.f.state='confirmed';assert.equal(h.step(5),false);assert.equal(h.f.clears,c0+1);assert.ok(!h.body.hasAttribute('data-world63-map-loading'));assert.equal(h.f.frames,1);negatives++;
// A foreign marker alone is ownership evidence, even if a separate
// implementation has not attached the general body loader attribute.
const j=fixture(candidate.city);j.step(1);j.f.local=true;j.step(2);j.f.local=false;j.note.dataset.waiting='foreign';j.step(3);assert.equal(j.note.dataset.waiting,'foreign');assert.ok(!j.body.hasAttribute('data-world63-map-loading'));j.f.scene=true;j.step(4);j.f.scene=false;j.step(5);assert.equal(j.note.dataset.waiting,'foreign');assert.ok(!j.body.hasAttribute('data-world63-map-loading'));negatives++;
// Direct wait→ready in the same frame as scene end/owner denial cannot
// retain stale blocked input. Previously admitted ordinary owner is untouched.
const k=fixture(candidate.city);k.step(1);k.f.local=true;k.step(2);k.f.scene=true;k.f.local=false;k.step(3);const kc=k.f.clears;k.f.scene=false;k.f.state='confirmed';assert.equal(k.step(4),false);assert.equal(k.f.clears,kc+1);assert.equal(k.f.frames,1);negatives++;
const l=fixture(candidate.city);l.step(1);l.f.local=true;l.step(2);const lc=l.f.clears;l.f.local=false;l.f.state='confirmed';assert.equal(l.step(3),false);assert.equal(l.f.clears,lc+1);assert.equal(l.f.frames,1);negatives++;
// Initially permitted ordinary foot is unchanged.
for(const raw of [original,candidate.city]){const q=fixture(raw);q.f.local=true;q.step(1);assert.equal(q.f.frames,1);assert.equal(q.f.clears,0);assert.ok(!q.body.hasAttribute('data-world63-map-loading'));}
for(const raw of [original,candidate.city])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:raw}).status,0);
assert.throws(()=>stageR1263ScopeWaitPromotion(original+' '));
console.log(JSON.stringify({original:candidate.originalSHA,candidate:candidate.citySHA,exactInverse:candidate.exactInverse,oldLatchReproduced:true,actualScopeFunctionFixtures:negatives+4,negativeGuards:negatives,syntax:2,sourceOnly:true,officialAcceptance:false}));
