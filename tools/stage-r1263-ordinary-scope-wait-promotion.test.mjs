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
// Initially permitted ordinary foot is unchanged.
for(const raw of [original,candidate.city]){const q=fixture(raw);q.f.local=true;q.step(1);assert.equal(q.f.frames,1);assert.equal(q.f.clears,0);assert.ok(!q.body.hasAttribute('data-world63-map-loading'));}
for(const raw of [original,candidate.city])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:raw}).status,0);
assert.throws(()=>stageR1263ScopeWaitPromotion(original+' '));
console.log(JSON.stringify({original:candidate.originalSHA,candidate:candidate.citySHA,exactInverse:candidate.exactInverse,oldLatchReproduced:true,actualScopeFunctionFixtures:negatives+4,negativeGuards:negatives,syntax:2,sourceOnly:true,officialAcceptance:false}));
