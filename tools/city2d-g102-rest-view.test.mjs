import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const start=src.indexOf("const status=add(details,'output','小憩可恢复少量体力。本程一次。');");
const end=src.indexOf('paintCabinRest(clock());',start);
const view=src.match(/^ +restore\.onview=inside=>\{[^\n]+\}$/m)?.[0];
assert.ok(start>=0&&end>start&&view);
const source='let paintCabinRest;\n'+src.slice(start,end)+view+'\n({rest,status,paintCabinRest})';

test('G102 rest follows the visible cabin and preserves current journey status',async()=>{
 const game={dataset:{cabin:'高铁'}},seat={id:'same-g102'},calls=[];
 let side=0,now=1000,same=true,near=true;
 const restore={windowSide:()=>side};
 const controls=runInNewContext(source,{
  game,seat,restore,view:{},cameraControl:{label:()=>''},refreshTurnLabels(){},details:{},
  add:(_d,_tag,textContent)=>({textContent,hidden:false,setAttribute(){}}),
  btn:(_d,textContent,click)=>({textContent,hidden:false,disabled:false,click}),
  atG102RestSeat:()=>near,position:()=>[466,402],clock:()=>now,
  railRecord:()=>({railJourney:same?seat:{id:'other'}}),
  railLife:async op=>{calls.push(op);return {}}
 });
 const {rest,status,paintCabinRest}=controls;
 const switchTo=inside=>{
  if(inside)game.dataset.cabin='高铁';else delete game.dataset.cabin;
  restore.onview(inside);
 };
 paintCabinRest(now);
 assert.equal(rest.hidden,false);
 assert.equal(rest.disabled,false);
 switchTo(false);
 assert.ok(rest.hidden&&status.hidden&&rest.disabled);
 await rest.click();
 assert.equal(calls.length,0);
 switchTo(true);
 assert.equal(rest.disabled,false);
 assert.equal(rest.textContent,'在座位旁小憩');
 seat.cabinRest={readyMotion:7500,completedAt:null};
 side=-1;paintCabinRest(now);
 assert.ok(rest.hidden&&status.hidden&&rest.disabled);
 await rest.click();
 assert.equal(calls.length,0);
 side=0;paintCabinRest(now);
 assert.equal(rest.hidden,false);
 assert.equal(rest.textContent,'小憩中 · 7 秒');
 assert.equal(rest.disabled,true);
 now=7500;paintCabinRest(now);
 assert.equal(rest.textContent,'结束小憩');
 assert.equal(rest.disabled,false);
 seat.cabinRest.completedAt=now;
 switchTo(false);switchTo(true);
 assert.equal(rest.textContent,'本程已小憩');
 assert.equal(rest.disabled,true);
 same=false;paintCabinRest(now);
 assert.equal(rest.disabled,true);
 near=false;paintCabinRest(now);
 assert.equal(rest.textContent,'请走到小憩位');
});
