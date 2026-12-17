import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY,column} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {wards} from '../site/city2d-atlas.js';
import {identity,locate,householdContact,routinePhase,populationPerBlock,day,second,routineScene} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';
assert.equal(process.env.CITY_NATIONAL,'1');
function scene(){
 const map=region(simulate(0));expand(map,0,()=>{});
 return map
}
const map=scene(),reload=scene();
test('杏花旧坊: all nineteen real residents keep commutes and meals, but never cross to a fictitious relative address',()=>{
 const {i,j,name}=wards[0];assert.equal(name,'杏花旧坊');
 const tile=map.at(i*width,originY(j)),next=map.at((i+1)*width,originY(j));
 const home=tile.lots.find(l=>l.use==='residential'),store=tile.lots.find(l=>l.use==='retail'),office=next.lots[0];
 assert.ok(home&&store&&office);
 const state=new Map(),seams={commute:0,market:0,household:0};
 for(let slot=0;slot<populationPerBlock;slot++){
  const id='local-'+i+'-'+j+'-'+slot,p=identity(id),contact=householdContact(p);
  assert.ok(contact&&contact.slot!==p.slot&&contact.i===p.i&&contact.j===p.j);
  let last=null;
  const stages=new Set();
  for(let now=0;now<day;now+=second){
   const k=routinePhase(p,now).index,q=locate(map,p,now,[]);
   assert.equal(q.id,id);stages.add(k);
   if(k===1){assert.equal(q.entrance,office.plotId+':1');assert.equal(q.activity,'在岗')}
   if(k===3){assert.equal(q.entrance,store.plotId+':1');assert.equal(q.activity,'选购晚餐')}
   if(k>=4){assert.equal(q.entrance,home.plotId+':1');assert.notEqual(q.activity,'探亲');}
   if(k>=5){assert.equal(q.room,home.plotId+':1');assert.equal(q.step,0)}
   if(q.room==='street')assert.ok(!blocker('street',q.x,q.y,map,true),id);
   if(last?.room==='street'&&q.room==='street'&&column(last.x)!==column(q.x))
    seams[k===0?'commute':k===2?'market':'household']++;
   if(slot<3&&now%(360*second)===0)assert.deepEqual(locate(reload,p,now,[]),q);
   last=q;
  }
  assert.equal(stages.size,8);
  state.set(id,last);
 }
 assert.equal(state.size,populationPerBlock);
 // Old exact baseline crossed to another household and back twice per NPC.
 assert.deepEqual(seams,{commute:19,market:19,household:0});
});
test('street and interior have no duplicated atlas IDs near a surveyed hour boundary',()=>{
 const {i,j}=wards[0],tiles=[map.at(i*width,originY(j)),map.at((i+1)*width,originY(j))];
 const tile=tiles[0],ids=new Set(Array.from({length:populationPerBlock},(_,slot)=>'local-'+i+'-'+j+'-'+slot));
 const home=tile.lots.find(l=>l.use==='residential').plotId+':1';
 for(const stamp of [16,17,18,19,20,21,22].flatMap(h=>[h*3600000-1,h*3600000,h*3600000+1])){
  const street=routineScene(map,tiles,'street',[],stamp).filter(p=>ids.has(p.id));
  const interior=routineScene(map,tiles,home,[],stamp).filter(p=>ids.has(p.id));
  assert.equal(new Set([...street,...interior].map(p=>p.id)).size,street.length+interior.length);
 }
});
