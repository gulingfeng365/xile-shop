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

test('same real measured streets survive a temporarily hidden shop floor without new halfway appearances',{skip:!FILE||!PIN},()=>{
 const f=fixture(),reference=fixture(),{ms,rows}=midpoint(f,1,10000),prior=byId(rows);
 const known=reference.sample(ms,1,'start'),later=ms+20000,expected=reference.sample(later,1,'drain');
 assert.ok(expected.length&&expected.length<known.length);
 // The floor/hidden branch calls no street renderer. Its owner suspends local
 // artwork, then the first outdoor render can still precede the next reader.
 assert.equal(f.sample(ms,1,'suspend').length,0);
 assert.equal(f.sample(later,1,'suspend').length,0);
 const after=f.sample(later,1,'start');
 for(const q of after){
   const old=prior.get(q.id);
   assert.ok(old,'no new halfway model '+q.id);
   assert.equal(q.destinationDoor,old.destinationDoor);
   assert.ok(q.progress>=old.progress&&Math.hypot(q.x-old.x,q.y-old.y)<=760.1);
 }
 assert.deepEqual(after.map(exact),expected.map(exact),'resume exactly the continuously known in-flight routes');
 console.log(JSON.stringify({realSignedBlocks:f.blocks.length,before:rows.length,resumed:after.length,newMidway:after.filter(q=>!prior.has(q.id)).length,formalPresence:false}));
 // A real authority rollback and an explicit mode shutdown still discard all.
 f.sample(ms+1001,1,'suspend');assert.equal(f.sample(ms+500,1,'drain').length,0);
 f.sample(ms+2000,1,'start');f.sample(ms+2000,1,'off');
 assert.equal(f.sample(ms+2000,1,'drain').length,0);
});

test('same authoritative instant at scene return preserves all original measured local models; explicit off clears',{skip:!FILE||!PIN},()=>{
 const f=fixture(),{ms,rows}=midpoint(f,1,10000);
 f.walker.suspend();
 assert.deepEqual(f.sample(ms,1,'suspend'),[]);
 sameModels(rows,f.sample(ms,1,'start'));
 f.walker.suspend();
 f.walker.invalidate();
 assert.equal(f.sample(ms,1,'drain').length,0);
});
test('actual shared host distinguishes temporary suspension from explicit off and historical modes',()=>{
 const src=readFileSync(new URL('../../site/city2d-rebuild-game.js',import.meta.url),'utf8');
 assert.match(src,/population\.watch\(info=>\{[\s\S]*?if\(info\.mode!=='live-v1'\)sampler\?\.invalidate\(\);[\s\S]*?else if\(info\.suspended\)sampler\?\.suspend\(\);/);
 assert.match(src,/const admission=allow\?'start':s\.mode==='live-v1'\?\(s\.suspended\?'suspend':s\.plans>0\?'drain':'off'\):'off';/);
});
