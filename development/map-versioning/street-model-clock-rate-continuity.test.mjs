import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {npcSceneSample} from '../../site/city2d-routine.js';
import {openDistrict} from '../../site/city2d-rebuild-district.js';
import {streetGround} from '../../site/city2d-rebuild-ground.js';
import {createRebuildWalkers} from '../../site/city2d-rebuild-walkers.js';
const FILE=process.env.REBUILD_DISTRICT,PIN=process.env.REBUILD_PIN;
const hour=ms=>Math.floor((ms+576000)%1728000/72000),slow=1.5/50;
function fixture(){
 const bytes=readFileSync(FILE),pin=JSON.parse(readFileSync(PIN));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4');
 assert.equal(pin.manifestDigest,'83dec8a41e65826f5a3cc6227710e0a48525ca2949ecad6ac2fcd781fa8b34ee');
 const dm=openDistrict(JSON.parse(bytes)),lot=dm.locate('xlb-yd-xl-xlc-main-0001-10zz'),
 [x,y]=lot.sidewalk,blocks=dm.around([x-1800,y-1800,3600,3600]),ground=streetGround(dm);
 assert.equal(lot.name,'喜乐城超市 47951号');assert.ok(blocks.length>1);
 const walker=createRebuildWalkers({ground});
 return {blocks,ground,walker,sample(ms,scale,mode='start',labelHour=hour(ms)){
  const rows=blocks.flatMap(block=>walker.sample({rebuild:{blocks:[block],bounds:block.envelope}},ms,labelHour,scale,mode));
  assert.equal(new Set(rows.map(p=>p.id)).size,rows.length);
  for(const p of rows){assert.ok(p.modelOnly&&!p.formalPresence&&!p.actualDuty);assert.ok(ground.clear([p.x,p.y],[p.x,p.y]));}
  return rows;
 }};
}
function midpoint(f,scale,start=0){
 for(let k=0;k<2000;k++){
  const ms=start+k*100*scale,rows=f.sample(ms,scale);
  if(rows.some(p=>p.progress>.2&&p.progress<.7))return {ms,rows};
 }
 throw Error('no walking model on actual survey');
}
const byId=rows=>new Map(rows.map(p=>[p.id,p]));
const exact=p=>[p.id,p.x,p.y,p.dir,p.step,p.progress,p.originDoor,p.destinationDoor];
function sameModels(before,after){
 const current=byId(after);
 for(const p of before){
  const q=current.get(p.id);assert.ok(q,'rate change cannot replace already walking model '+p.id);
  assert.deepEqual(exact(q),exact(p));
 }
 for(const q of after)if(!before.some(p=>p.id===q.id))assert.ok(q.progress<1e-7,'no mid-route appearance');
}
function advanced(f,before,after,bound){
 const current=byId(after);
 for(const p of before){
  const q=current.get(p.id);
  if(!q){assert.ok(Math.hypot(p.x-p.door[0],p.y-p.door[1])<=bound,'arrival only at measured door');continue}
  assert.equal(q.destinationDoor,p.destinationDoor);assert.ok(q.progress>=p.progress);
  assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<=bound+1e-5);
  assert.ok(f.ground.clear([p.x,p.y],[q.x,q.y]));
 }
}
test('genuine measured street models retain exact IDs/positions on 50→1.5→50 with frozen same instant',{skip:!FILE||!PIN},()=>{
 const f=fixture(),{ms,rows}=midpoint(f,1),beforeIds=rows.map(p=>p.id),slowed=f.sample(ms,slow);
 console.log(JSON.stringify({measuredBlocks:f.blocks.length,oldModels:rows.length,rateSwitchModels:slowed.length,retained:slowed.filter(q=>beforeIds.includes(q.id)).length,formalPresence:false}));
 sameModels(rows,slowed);
 for(let i=0;i<30;i++)sameModels(slowed,f.sample(ms,slow));
 const ms2=ms+3,moved=f.sample(ms2,slow);advanced(f,slowed,moved,3.8);
 assert.ok(moved.some(p=>slowed.some(q=>p.id===q.id&&Math.hypot(q.x-p.x,q.y-p.y)>0)));
 const resumed=f.sample(ms2,1);sameModels(moved,resumed);
 advanced(f,resumed,f.sample(ms2+100,1),3.8);
});
test('genuine measured 1.5→50→1.5 during drain reaches original doors with no new IDs',{skip:!FILE||!PIN},()=>{
 const f=fixture(),{ms,rows}=midpoint(f,slow),first=f.sample(ms,slow,'drain');
 sameModels(rows,first);
 const active=f.sample(ms,1,'drain');sameModels(first,active);
 const members=new Set(active.map(p=>p.id));let prior=active,art=ms,marching=0,rate=1,exited=0;
 for(let k=1;k<=24000&&prior.length;k++){
  if(k===50){const switched=f.sample(art,slow,'drain');sameModels(prior,switched);rate=slow;prior=switched}
  art+=20*rate;
  const out=f.sample(art,rate,'drain');
  assert.ok(out.every(p=>members.has(p.id)));
  advanced(f,prior,out,.77);
  exited+=prior.filter(p=>!out.some(q=>q.id===p.id)).length;
  marching+=out.filter(p=>prior.some(q=>q.id===p.id&&Math.hypot(p.x-q.x,p.y-q.y)>0)).length;
  prior=out;
 }
 assert.ok(marching>100);assert.equal(prior.length,0);assert.equal(exited,members.size);
 console.log(JSON.stringify({drainCompletedAtOriginalDoors:exited,physicalMovingSamples:marching,newModels:0,formalPresence:false}));
});
test('invalid display-hour frame does not change model admission; authoritative rollback or off still clears',{skip:!FILE||!PIN},()=>{
 const f=fixture(),{ms,rows}=midpoint(f,1,10000);
 assert.equal(f.sample(ms,slow,'start',(hour(ms)+1)%24).length,0);
 sameModels(rows,f.sample(ms,slow));
 assert.equal(f.sample(ms-1,slow,'drain').length,0,'actual rollback must not replay retained walkers');
 f.sample(ms+10000,slow,'start');assert.equal(f.sample(ms+10000,slow,'off').length,0);
 assert.equal(f.sample(ms+10000,1,'drain').length,0,'off state must not re-admit hidden walkers after rate change');
});

test('real archived authoritative night instant survives frozen and nonzero rate transition without extra motion',{skip:!FILE||!PIN||!process.env.XILE_ANON_STREET_FIXTURE},()=>{
 const dir=process.env.XILE_ANON_STREET_FIXTURE,idx=JSON.parse(readFileSync(join(dir,'index.json'))),
 bytes=readFileSync(join(dir,'head.bin'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),idx.head.sha);
 const head=JSON.parse(bytes),clock=npcSceneSample(head.target);
 assert.equal(head.sequence,1);assert.equal(clock.hour,1);
 const f=fixture(),{ms,rows}=midpoint(f,1,clock.artMs);
 // On a transition between two renders the precise rate-switch instant
 // is unknown. The one transition frame must not overshoot the slower
 // physical conversion; there is no calendar-label based re-sampling.
 const later=ms+30,changed=f.sample(later,slow);advanced(f,rows,changed,1.15);
 const frozen=f.sample(later,slow);sameModels(changed,frozen);
 for(let k=0;k<30;k++)sameModels(frozen,f.sample(later,slow));
 sameModels(frozen,f.sample(later,1));
 assert.ok(changed.some(p=>rows.some(q=>q.id===p.id)));
 console.log(JSON.stringify({archivedSeal:head.sequence,authoritativeSample:clock.worldMs,nightHour:clock.hour,oldModels:rows.length,retained:changed.filter(p=>rows.some(q=>q.id===p.id)).length,formalPresence:false}));
});
