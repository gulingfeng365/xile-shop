import assert from 'node:assert/strict';
import {test} from 'node:test';
import {coreI,coreJ,streetTop} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate,width} from '../../site/city2d-region.js';
import {lakeFooting} from '../../site/city2d-geometry.js';
import {readWorld63LakeSafetyFooting} from './world63-lake-exposure-candidate.mjs';
import {isolatedLakeSafetyPreview,createWorld63LakeSafetyPreview,bindWorld63LakeSafetyPreview}
 from './world63-lake-safety-preview.mjs';

const epoch=Object.freeze({id:'fixture-park-world',at:1000});
const world=expand(region(simulate(12)),12,()=>{});
const x=(coreI+1)*width,y=streetTop(coreJ+1);
const deep=Object.freeze([x+420,y+343]);
const tile=world.at(...deep);
assert.equal(tile.lake,true);
assert.equal(lakeFooting(tile,...deep)?.kind,'deep');
const span=(start,end,from,at,motion='linear')=>({kind:'continuous-footing',room:'street',from,at,
 segments:[{from,to:at,start,end,motion}]});
// Find an actual clear footpath from the real lake center, through its shallow
// rim and onto the physical shore. This is only the offline game geometry.
const pair=Array.from({length:24},(_,i)=>Math.PI*i/12).flatMap(angle=>{
 const p=k=>[deep[0]+k*212*Math.cos(angle),deep[1]+k*119*Math.sin(angle)];
 const shallow=p(.84),dry=p(1.04);
 return readWorld63LakeSafetyFooting(world,span(deep,shallow,1100,1101))?.region==='shore'&&
  readWorld63LakeSafetyFooting(world,span(shallow,dry,1101,1102))?.region==='dry'?[[shallow,dry]]:[];
})[0];
assert.ok(pair,'actual park needs one real passable wet-to-shore route');
const [shore,dry]=pair;

const actor=(proof,uid='preview-cid-A',generation=3)=>Object.freeze({
 cid:uid,generation,health:74,
 vitals:Object.freeze({natural:19,protection:Object.freeze({key:'fixture-safety-prop',durability:7,max:12})}),
 possessions:Object.freeze({keepsake:1}),lifeStatus:'active',
 ...(proof===undefined?{}:{swimming:Object.freeze(typeof proof==='object'?proof:{actorCid:uid,generation,certifiedAt:1050,trained:proof})})
});
function fixture(who){
 const reads={lookups:0,external:0,writes:0},records=new Map();
 let last=deep,clockRevision=2,seq=0;
 let head={actorKey:'ordinary-fictional-A',actor:who,epoch,version:5,clock:{paused:false,worldMs:1100,revision:clockRevision}};
 function scope(){
  const {actorKey,actor,epoch,version,clock}=head;
  return {actor:actorKey,cid:actor.cid,generation:actor.generation,epochId:epoch.id,epochAt:epoch.at,
    version,now:clock.worldMs,clockRevision:clock.revision};
 }
 let redirect=null;
 const loop=createWorld63LakeSafetyPreview({policy:isolatedLakeSafetyPreview,officialWorld:world,
  readHead:async()=>head,
  lookup:async req=>{reads.lookups++;const a=records.get(req.frameId);return redirect?redirect(req,a):a}
 });
 const queue=(next=deep,opt={})=>{
  const from=head.clock.worldMs+(opt.gap?3:0),at=from+4;
  head={...head,version:head.version+1,clock:{paused:false,worldMs:at,revision:clockRevision}};
  const id='fixture-frame-'+(++seq),coords=opt.aim??last;
  const motion=span(coords,next,from,at,coords.every((n,i)=>n===next[i])?'held':'linear');
  const q={frameId:id,op:'lake-safety-frame',scope:scope(),motion,sequence:seq,...opt.extra};
  last=next;records.set(id,q);return id;
 };
 const state=()=>head.actor;
 const turn=(next,opt)=>loop.observe(queue(next,opt));
 const switchActor=()=>{last=deep;head={...head,actorKey:'ordinary-fictional-B',actor:actor(undefined,'preview-cid-B',4)}};
 return {loop,queue,turn,reads,state,switchActor,redirect:f=>{redirect=f},
  changeEpoch:()=>{head={...head,epoch:{id:'fixture-other-epoch',at:1001}}}};
}
function display(){
 const panel={},notice={},help={addEventListener(k,f){if(k==='click')this.click=f;}};
 return {panel,notice,help};
}

test('real map frame, ordinary game help and verified shallow-to-shore feedback',async()=>{
 const a=actor(false),f=fixture(a),d=display();
 const render=bindWorld63LakeSafetyPreview(d,f.loop);
 const start=await render(f.queue());assert.equal(start.mode,'deep-danger');assert.equal(d.help.disabled,false);
 const asked=await d.help.click();assert.equal(asked.mode,'awaiting-help');assert.match(d.notice.textContent,/脱险尚未确认/);
 assert.equal(d.help.disabled,true);assert.equal((await d.help.click()).mode,'awaiting-help');
 assert.equal((await render(f.queue(shore))).mode,'safe-shallows');assert.equal(d.help.hidden,true);
 assert.equal((await render(f.queue(dry))).mode,'safe-shore');assert.equal(d.notice.textContent,'已回到岸上。');
 assert.equal((await render(f.queue(dry))).mode,'safe-shore','do not flash away the verified shore status');
 assert.strictEqual(f.state(),a);assert.deepEqual(f.reads,{lookups:4,external:0,writes:0});
});

test('only confirmed untrained, contiguous deep frames can reach temporary down, never a permanent life transition',async()=>{
 const known=actor(false),f=fixture(known);
 assert.equal((await f.turn()).mode,'deep-danger');assert.equal((await f.turn()).temporarilyDown,false);
 let v=await f.turn();assert.equal(v.mode,'temporarily-down');assert.equal(v.temporarilyDown,true);assert.equal(v.canAsk,true);
 v=await f.loop.requestHelp();assert.equal(v.helpPending,true);assert.equal(v.temporarilyDown,true);
 assert.equal((await f.turn(shore)).temporarilyDown,false);
 const exit=await f.turn(dry);assert.equal(exit.mode,'safe-shore');assert.equal(exit.helpPending,false);
 assert.strictEqual(f.state(),known);assert.equal(known.health,74);assert.equal(known.lifeStatus,'active');assert.equal(known.generation,3);
});

test('a certified role, no certificate, a wrong life or future certificate cannot be treated as untrained',async()=>{
 for(const [owner,expected] of [[actor(true),'deep-trained'],[actor(undefined),'deep-unknown'],
  [actor({actorCid:'preview-cid-previous',generation:3,certifiedAt:1050,trained:false}),'deep-unknown'],
  [actor({actorCid:'preview-cid-A',generation:2,certifiedAt:1050,trained:false}),'deep-unknown'],
  [actor({actorCid:'preview-cid-A',generation:3,certifiedAt:9000,trained:false}),'deep-unknown']]){
  const f=fixture(owner);for(let i=0;i<7;i++){const v=await f.turn();assert.equal(v.mode,expected);assert.equal(v.temporarilyDown,false);}
  assert.equal((await f.loop.requestHelp()).mode,'awaiting-help');
  assert.equal((await f.turn(shore)).mode,'safe-shallows');assert.strictEqual(f.state(),owner);
 }
});

test('replay and sparse time do not accrue verified danger',async()=>{
 const f=fixture(actor(false)),id=f.queue();
 assert.equal((await f.loop.observe(id)).temporarilyDown,false);
 for(let i=0;i<10;i++)assert.equal((await f.loop.observe(id)).temporarilyDown,false);
 const two=await f.turn();assert.equal(two.temporarilyDown,false);
 assert.equal((await f.turn(deep,{gap:true})).temporarilyDown,false);
 assert.equal((await f.turn()).temporarilyDown,false);
 assert.equal((await f.turn()).temporarilyDown,true);
});

test('same role and epoch verified after lookup; old aid cannot leak to a new character or epoch',async()=>{
 const f=fixture(actor(false));
 assert.equal((await f.turn()).mode,'deep-danger');
 await f.loop.requestHelp();
 let resume;f.redirect(async(_req,fixed)=>{await new Promise(r=>{resume=r});return fixed;});
 const old=f.turn();while(!resume)await Promise.resolve();
 f.switchActor();resume();assert.equal((await old).mode,'pending-proof');
 f.redirect(null);assert.equal((await f.loop.requestHelp()).helpPending,false);
 assert.equal((await f.turn()).mode,'deep-unknown');await f.loop.requestHelp();
 const stale=f.queue();f.changeEpoch();assert.equal((await f.loop.observe(stale)).mode,'pending-proof');
 assert.equal((await f.loop.requestHelp()).helpPending,false);
});

test('absent, unbound or malformed proof cannot classify client coordinates as validated motion',async()=>{
 assert.throws(()=>createWorld63LakeSafetyPreview({officialWorld:world,readHead:()=>null,lookup:()=>true}),/private isolated/);
 const f=fixture(actor(false));
 assert.equal((await f.loop.observe('unknown-frame')).mode,'pending-proof');
 const id=f.queue();f.redirect((_req,record)=>({...record,scope:{...record.scope,cid:'different'}}));
 assert.equal((await f.loop.observe(id)).mode,'pending-proof');
 f.redirect((_req,record)=>({...record,motion:{...record.motion,segments:[],clientPoint:deep}}));
 assert.equal((await f.loop.observe(id)).mode,'pending-proof');
 assert.equal((await f.loop.requestHelp()).canAsk,false);
 f.redirect(null);assert.equal((await f.loop.observe(id)).mode,'deep-danger');
});

test('initial shallow or verified dry footpaths alone offer no risk or help request',async()=>{
 const f=fixture(actor(false));
 assert.equal((await f.turn(shore)).mode,'shallows');assert.equal((await f.loop.requestHelp()).helpPending,false);
 const back=await f.turn(dry);assert.equal(back.mode,'safe-shore');assert.equal(back.temporarilyDown,false);
 assert.equal((await f.loop.requestHelp()).canAsk,false);
});

test('individually valid deep frames do not combine when their exact footing endpoints do not meet',async()=>{
 const anotherDeep=[deep[0]+12,deep[1]];
 assert.equal(readWorld63LakeSafetyFooting(world,span(anotherDeep,anotherDeep,1100,1101,'held'))?.completeDeep,true);
 const owner=actor(false),f=fixture(owner);
 assert.equal((await f.turn()).mode,'deep-danger');
 assert.equal((await f.turn()).mode,'deep-danger');
 const id=f.queue(anotherDeep,{aim:anotherDeep});
 assert.equal((await f.loop.observe(id)).mode,'pending-proof');
 f.redirect((_req,r)=>({...r,motion:span(deep,anotherDeep,r.motion.from,r.motion.at)}));
 assert.equal((await f.loop.observe(id)).mode,'temporarily-down');
 assert.strictEqual(f.state(),owner);
});

test('an unjoined or gapped observation cannot clear verified deep water or pending help',async()=>{
 const owner=actor(false),f=fixture(owner);
 await f.turn();
 assert.equal((await f.loop.requestHelp()).mode,'awaiting-help');
 const detached=f.queue(dry,{aim:dry});
 assert.equal((await f.loop.observe(detached)).mode,'pending-proof');
 f.redirect((_req,r)=>({...r,motion:span(deep,deep,r.motion.from,r.motion.at,'held')}));
 assert.equal((await f.loop.observe(detached)).mode,'awaiting-help');
 f.redirect(null);
 const gapped=f.queue(shore,{aim:deep,gap:true});
 assert.equal((await f.loop.observe(gapped)).mode,'pending-proof');
 f.redirect((_req,r)=>({...r,motion:span(deep,shore,r.motion.from-3,r.motion.at)}));
 assert.equal((await f.loop.observe(gapped)).mode,'safe-shallows');
 f.redirect(null);
 const exit=await f.turn(dry);
 assert.equal(exit.mode,'safe-shore');assert.equal(exit.helpPending,false);
 assert.strictEqual(f.state(),owner);
});
