import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterEntry} from '../development/society/workforce.mjs';
import {identity,locate,roomTile,routineScene,day} from '../site/city2d-routine.js';
import {region,simulate} from '../site/city2d-region.js';
import {address} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {expand} from '../site/city2d-roam.js';
assert.equal(process.env.CITY_NATIONAL,'1');

const clock=day-8*3600000,at=seconds=>clock+seconds*1000;
const person=identity('civic-31'),arrival=28515,office=address(0,6).id+':1';
const map=()=>expand(region(simulate(0)),0,()=>{});
function staff(){
 const firms=Array.from({length:12},(_,sector)=>({open:true,name:address(0,sector).name}));
 const current={firms,now:clock,npcs:[]};
 current.npcs[person.index]={plan:{visit:'home'}};
 firms[person.firm].crew=[];
 firms[person.firm].crew[person.slot]=rosterEntry(current,person.firm,person.slot);
 return firms
}
function surroundExistingDoor(w,point){
 const [x,y]=point,tile=w.at(x,y),boxes=tile.boxes??[],readRevision=w.busGroundRevision;
 let revision=0;w.busGroundRevision=()=>readRevision()+revision;
 // Isolated survey: one obstacle with the existing physical box shape at
 // the audited door, not a real construction order or a cosmetic sign.
 const fixture=[x-tile.x-10,y-tile.y-10,20,20];
 assert.equal(blocker('street',x,y,w,true),undefined);
 return {
  close(){tile.boxes=[...boxes,fixture];revision++;assert.ok(blocker('street',x,y,w,true))},
  open(){tile.boxes=boxes;revision++;assert.equal(blocker('street',x,y,w,true),undefined)}
 }
}
test('a fixed blocker stops the real commute at its observed safe point and does not eject an already observed employee',()=>{
 const w=map(),c=staff(),good=locate(w,person,at(arrival-20),c);
 assert.ok(good?.room==='street');
 const nearest=w.at(good.x,good.y);
 const street=routineScene(w,[nearest],'street',c,at(arrival-20)).find(x=>x.id===person.id);
 assert.ok(street,'witnessed this actual assigned worker, not a fabricated position');
 assert.ok(Math.hypot(good.door[0]-good.x,good.door[1]-good.y)>60);
 const repair=surroundExistingDoor(w,good.door);
 repair.close();
 const waiting=locate(w,person,at(arrival-1),c);
 assert.deepEqual([waiting.x,waiting.y,waiting.room,waiting.step],[street.x,street.y,'street',0]);
 assert.equal(waiting.activity,'通勤受阻，原地等待');
 assert.ok(!blocker('street',waiting.x,waiting.y,w,true));
 assert.equal(locate(w,person,at(arrival),c),undefined,'awaiting employee cannot appear behind the barrier');
 repair.open();
 const noon=at(12*3600),tile=roomTile(w,office);
 const seen=routineScene(w,[tile],office,c,noon).find(x=>x.id===person.id);
 assert.ok(seen,'actual rostered indoor room was projected before the external obstruction');
 repair.close();
 const retained=locate(w,person,noon+60000,c);
 assert.deepEqual([retained.x,retained.y,retained.room,retained.step],[seen.x,seen.y,office,0]);
 assert.equal(retained.activity,'在岗');
 const cold=map();
 const coldDoor=locate(cold,person,at(arrival-20),c).door;
 surroundExistingDoor(cold,coldDoor).close();
 assert.equal(locate(cold,person,noon,c),undefined,'no evidence of arrival in a cold obstructed map');
 assert.equal(locate(w,person,noon+day,c),undefined,'yesterday is not evidence of today’s shift');
});

test('a confirmed closed destination itself never projects a new arrival',()=>{
 const w=map(),c=staff(),approach=locate(w,person,at(arrival-20),c);
 assert.equal(approach.entrance,office);
 const lot=w.venues.get(office.split(':')[0]);assert.ok(lot);lot.closed=true;
 assert.equal(locate(w,person,at(arrival),c),undefined);
 lot.closed=false;
 assert.equal(locate(w,person,at(arrival),c).room,office);
});
