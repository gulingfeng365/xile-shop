import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {address}=await import('../site/city2d-jobs.js');
const {indoorCrowd}=await import('../site/city2d-crowd.js');
const {blocker}=await import('../site/city2d-geometry.js');
const map=()=>expand(region(simulate(0)),0,()=>{});
const day=1_728_000,hour=72_000;
const guests=(lot,clock,floor=1)=>indoorCrowd(lot,clock,Math.floor(((clock+8*hour)%day+day)%day/hour),floor);

test('Cloud Port public foyer NPCs follow one door to a real counter per visit, then leave',()=>{
 const world=map(),cold=map();
 const expected={0:'云埠市市政厅',3:'云埠市商业银行',4:'云埠市中心医院',6:'云埠市面包房',8:'云埠市货运站'};
 for(const [sector,name] of Object.entries(expected)){
  const {id,i,j}=address(1,Number(sector));
  const tile=world.at(i*width,originY(j)),lot=tile.lots.find(x=>x.plotId===id);
  const coldLot=cold.at(i*width,originY(j)).lots.find(x=>x.plotId===id);
  assert.equal(lot.name,name);
  const door=tile.stops[id];
  assert.ok(door&&[0,-12,12].some(dx=>!blocker('street',door[0]+dx,door[1],world,true)),name+' has feet within the actual entrance approach');
  const seen=[];let staffId;
  for(let clock=day;clock<2*day;clock+=200){
   const a=guests(lot,clock),b=guests(coldLot,clock);
   assert.deepEqual(a,b,'hard reload at same shared clock '+clock);
   assert.equal(a[0].id,indoorCrowd(lot,0,Math.floor(((clock+8*hour)%day)/hour))[0].id);
   const q=a.find(p=>p.activity);
   if(Math.floor(((clock+8*hour)%day)/hour)===9){
    staffId??=a[0].id;assert.equal(a[0].id,staffId);
    assert.ok(a.length>=5,'normal staff and patrons remain');
   }
   if(!q)continue;
   assert.ok(!blocker(id+':1',q.x,q.y,world,true),name+' indoor path crosses no furniture');
   seen.push({clock,q});
  }
  assert.ok(seen.length>=185,name+' one realistic visit');
  assert.ok(seen[0].q.y>=485&&seen.at(-1).q.y>=485);
  assert.ok(seen.some(({q})=>q.y===250&&q.step===0));
  assert.equal(new Set(seen.map(({q})=>q.id)).size,1,'same visible actor');
  for(let k=1;k<seen.length;k++){
   assert.equal(seen[k].clock-seen[k-1].clock,200,'no departure and restart mid-visit');
   assert.ok(Math.abs(seen[k].q.y-seen[k-1].q.y)<=4.81);
  }
  const purpose=seen.findIndex(({q})=>q.step===0&&q.y===250),exit=seen.findIndex(({q})=>q.destination==='大厅出口');
  for(let k=1;k<purpose;k++)assert.ok(seen[k].q.y<=seen[k-1].q.y);
  for(let k=exit+1;k<seen.length;k++)assert.ok(seen[k].q.y>=seen[k-1].q.y);
  console.log(name,seen[0].q.id,Math.round((seen.at(-1).clock-seen[0].clock)/1000)+'s',seen[purpose].q.activity);
  assert.ok(!guests({...lot,closed:true},seen[purpose].clock).some(p=>p.activity));
  assert.ok(!guests(lot,seen[purpose].clock,2).some(p=>p.activity));
 }
});

test('Original capital, residence and unsupported workshop keep their own existing crowd policy',()=>{
 const world=map();
 for(const [city,sector] of [[0,0],[1,7]]){
  const {id,i,j}=address(city,sector),tile=world.at(i*width,originY(j));
  const lot=tile.lots.find(x=>x.plotId===id),clock=hour;
  assert.ok(guests(lot,clock).some(p=>p.x===520&&!p.activity),id);
  const home=tile.lots.find(x=>x.use==='residential');
  if(home)assert.ok(guests(home,clock).every(p=>!p.activity));
 }
});

test('An approved date label cannot create an extra visit or change the NPC local day',async()=>{
 const {createWorldSceneClock}=await import('../site/city2d-world-calendar.js');
 const {npcSceneSample}=await import('../site/city2d-routine.js');
 const world=map(),{id,i,j}=address(1,8),lot=world.at(i*width,originY(j)).lots.find(x=>x.plotId===id);
 let visits=0;let before=false;
 const a=createWorldSceneClock(),b=createWorldSceneClock();
 const iso='1995-01-01T04:00:00.000+08:00';
 const calendar={revision:'new-date-label',localIso:iso,displayInstantMs:Date.parse(iso)};
 for(let time=0;time<day;time+=200){
  const clock={worldMs:(2*day+time-8*hour)*50,paused:true},at=100;
  assert.ok(a.observe(clock,null,at)&&b.observe(clock,calendar,at));
  const get=scene=>{const f=npcSceneSample(scene.worldMs(at));return indoorCrowd(lot,f.artMs,f.hour,1)};
  assert.deepEqual(get(a),get(b));
  const present=get(a).some(p=>p.activity);
  if(present&&!before)visits++;
  before=present;
 }
 assert.equal(visits,1);
});
