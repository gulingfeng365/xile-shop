import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {coreX,coreY}=await import('../site/city2d-grid.js');
const {wards}=await import('../site/city2d-atlas.js');
const {layouts,address}=await import('../site/city2d-jobs.js');
const {outsideCrowd}=await import('../site/city2d-crowd.js');
const {passers}=await import('../site/city2d-footfall.js');
const {fillScene,identity,locate,inspectNpc,delayAt,day,second,routinePhase}=await import('../site/city2d-routine.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {INTENTS,WALK_UNITS_PER_GAME_SECOND,walkKmh,inspectActivity}=await import('../site/city2d-npc-activity.js');
const {evolvePopulation,sampleHouseholds}=await import('../site/city2d-population-evolution.js');
const {capitals}=await import('../site/city2d-cities.js');
const {wards:allWards,villages}=await import('../site/city2d-atlas.js');
const {nationalCensus,nationalActivitySeries,settlementRegularCount,settlementIntermittentCount,occasionalId}=await import('../site/city2d-settlement-population.js');
const {sceneResidentCap}=await import('../site/city2d-routine.js');

const map=expand(region(simulate(0)),0,()=>{});
const hourOf=s=>Math.floor((s/72+8)%24);
const ambient=(tile,s,scheduled=true)=>outsideCrowd(tile,s*1000,hourOf(s),false,scheduled);

function fixtures(){
 const list=[
  ['ginkgo',map.at(coreX+50,coreY+100)],
  ['apricot',map.at(wards[0].i*width,originY(wards[0].j))],
  ['yunbu',map.at(layouts[1][0][0]*width,originY(layouts[1][0][1]))],
  ['bakery',map.at(address(1,6).i*width,originY(address(1,6).j))],
  ['linhai',map.at(address(2,0).i*width,originY(address(2,0).j))]
 ];
 for(const city of [5,12,20]){
  const {i,j}=address(city,6);
  list.push(['city-'+city,map.at(i*width,originY(j))]);
 }
 return list;
}

test('visible street NPCs keep purpose-bound intents, anchors and distinct walking lanes',()=>{
 let sampled=0,moving=0;
 for(const [label,tile] of fixtures()){
  const tracks=new Map();
  for(const s of [0,180,360,540,720,900,1080,1260,1500]){
   const people=ambient(tile,s);
   const occupied=new Map();
   for(const p of people){
    sampled++;
    assert.ok(p.id&&p.job,label+' identity');
    if(p.intent){
     assert.ok(INTENTS.includes(p.intent)||p.intent==='dwell',label+' '+p.id+' '+p.intent);
     assert.ok(p.destination||p.origin||p.purpose,label+' '+p.id+' missing anchors');
    }
    if(tile.place&&!p.platform&&!String(p.id).startsWith('civic-')&&!String(p.id).startsWith('staff-'))
     assert.ok(!blocker('street',p.x,p.y,map,true),label+' '+p.id+' blocked');
    const lane=Math.round((p.y-tile.y)/8);
    occupied.set(lane,(occupied.get(lane)||0)+1);
    const prev=tracks.get(p.id);
    if(prev&&prev.s===s-0){}
    if(prev){
     const dt=s-prev.s;
     const dist=Math.hypot(p.x-prev.x,p.y-prev.y);
     if(dt>0&&dt<=180){
      const speed=dist/dt;
      assert.ok(speed<=WALK_UNITS_PER_GAME_SECOND.max+8,label+' '+p.id+' sprint '+speed.toFixed(1));
      if(dist>1)moving++;
     }
    }
    tracks.set(p.id,{x:p.x,y:p.y,s});
   }
  }
  assert.ok(tracks.size>=2,label+' visible crowd');
 }
 assert.ok(sampled>80&&moving>10);
});

test('ambient walkers do not reverse across the same roadway or teleport at dusk',()=>{
 for(const [label,tile] of fixtures()){
  const tracks=new Map();
  let roadEntries=0,teleports=0;
  for(let s=0;s<=1728;s+=2){
   const people=ambient(tile,s);
   const seen=new Set();
   for(const p of people){
    seen.add(p.id);
    const place=pedestrianRoadPlace(map.at(p.x,p.y),p.x,p.y);
    const prev=tracks.get(p.id);
    if(prev&&prev.s===s-2){
     const dist=Math.hypot(p.x-prev.x,p.y-prev.y);
     if(dist>80)teleports++;
     if(place==='road'&&prev.place!=='road')roadEntries++;
     if(place==='zebra'&&prev.place==='zebra'&&prev.dir&&Math.sign(p.x-prev.x)===-prev.dir){
      assert.fail(label+' '+p.id+' reversed on a zebra');
     }
    }
    tracks.set(p.id,{x:p.x,y:p.y,s,place,dir:Math.sign(p.dir||0)});
   }
  }
  assert.equal(teleports,0,label+' teleports');
  assert.ok(roadEntries<=12,label+' aimless road entries '+roadEntries);
 }
});

test('named residents complete commute, shop and home phases with inspectable traces',()=>{
 const actors=['ginkgo-0','ginkgo-4','local-'+wards[0].i+'-'+wards[0].j+'-0','civic-0','civic-61'];
 for(const id of actors){
  const p=identity(id);assert.ok(p,id);
  const seen=new Set(),intents=new Set();
  let last=null,walked=0;
  for(let t=0;t<1728;t++){
   const q=locate(map,p,t*second,[]);
   assert.equal(q.id,id);
   const trace=inspectNpc(map,id,t*second,[]);
   assert.equal(trace.id,id);
   assert.ok(trace.intent,id+' intent');
   assert.ok(trace.home||trace.workplace||trace.destination,id+' anchors');
   seen.add(q.activity);intents.add(q.intent);
   if(q.room==='street'){
    assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));
    if(last?.room==='street'){
     const step=Math.hypot(q.x-last.x,q.y-last.y);
     assert.ok(step<80,id+' jumped '+step);
     walked+=step;
     if(step>0.4){
      const kmh=walkKmh(step);
      assert.ok(kmh<12,id+' walk '+kmh);
     }
    }
   }
   last=q;
  }
  assert.ok(seen.size>=4,id+' phases '+[...seen]);
  assert.ok(intents.has('commute_work')||intents.has('shop')||intents.has('return_home'),id+' '+[...intents]);
  assert.ok(walked>80,id+' walked '+walked);
  const morning=locate(map,p,8*3600000,[]),evening=locate(map,p,21*3600000,[]);
  assert.notEqual(morning.activity,evening.activity,id);
 }
});

test('fillScene keeps scheduled commuters and visitors traceable across three cities',()=>{
 for(const city of [0,1,2]){
  const {i,j}=address(city,6);
  const tiles=[map.at(i*width,originY(j)),map.at((i+1)*width,originY(j))];
  const crowd=ambient(tiles[0],9*72);
  const scene=fillScene(map,tiles,'street',[{open:true,crew:[]}],9*3600000,{},crowd);
  assert.ok(scene.length>=4,'city '+city);
  const missing=scene.filter(p=>!p.intent);
  assert.equal(missing.length,0,'city '+city+' missing intent '+missing.map(p=>p.id).join(','));
  const ids=scene.map(p=>p.id);
  assert.equal(new Set(ids).size,ids.length);
 }
});

test('lunch and civic visitors remain one-purpose trips on open venues',()=>{
 const {i,j,id}=address(1,6);
 const tile=map.at(i*width,originY(j));
 const shop=tile.lots.find(lot=>lot.plotId===id);
 let lunch=0,civic=0;
 for(let t=240;t<700;t+=2){
  const out=[];passers(tile,t*second,{},delayAt,out);
  for(const p of out){
   if(p.lunchVisit){lunch++;assert.equal(p.intent,'lunch_errand');assert.equal(p.destination===shop.name||p.destination==='公交站旁',true)}
   if(p.sketchOuting){civic++;assert.equal(p.intent,'civic_visit')}
  }
 }
 const hall=address(1,0),hallTile=map.at(hall.i*width,originY(hall.j));
 for(let t=430;t<670;t+=2){
  const out=[];passers(hallTile,t*second,{},delayAt,out);
  civic+=out.filter(p=>p.sketchOuting).length;
 }
 assert.ok(lunch>0||civic>0);
 const closed=shop.closed;shop.closed=true;
 try{
  const out=[];passers(tile,300*second,{},delayAt,out);
  assert.equal(out.some(p=>p.lunchVisit),false);
 }finally{shop.closed=closed}
});

test('fourteen-day population evolution stays bounded, aging, employed and alive',()=>{
 const households=sampleHouseholds(6);
 assert.ok(households.length>=6);
 assert.ok(households.every(h=>h.members.length===19));
 const report=evolvePopulation(map,{days:14,seed:7,startMs:10*3600000,householdLimit:6});
 assert.equal(report.stable.residents,true);
 assert.equal(report.stable.households,true);
 assert.equal(report.stable.uniqueIds,true);
 assert.equal(report.stable.noDeaths,true);
 assert.equal(report.stable.noNaN,true);
 assert.equal(report.stable.boundedEmployment,true);
 assert.equal(report.stable.boundedMigration,true);
 assert.ok(report.start.residents>=100);
 assert.ok(report.start.employed>0);
 assert.ok(report.series.some(s=>s.shoppers>0));
 assert.equal(report.end.deaths,0);
 assert.equal(report.yearLater.residents,report.start.residents);
 assert.ok(report.yearLater.meanAge>=report.start.meanAge+0.99);
 assert.equal(report.yearLater.deaths,0);
 const ids=new Set(households.flatMap(h=>h.members.map(m=>m.id)));
 assert.equal(ids.size,report.start.residents);
 console.log(JSON.stringify({households:report.households,residents:report.start.residents,
  employed:report.start.employed,meanAge:report.start.meanAge,yearAge:report.yearLater.meanAge,
  samples:report.series.length}));
});

test('all 63 cities and 4410 settlements keep residents with dynamic ward and village sizes',()=>{
 const census=nationalCensus();
 assert.equal(census.cities,63);
 assert.equal(census.wards,1890);
 assert.equal(census.villages,2520);
 assert.equal(census.settlements,4410);
 assert.equal(census.emptySettlements,0);
 assert.equal(census.emptyCities,0);
 assert.equal(allWards.length+villages.length,4410);
 for(const city of census.perCity){
  assert.ok(city.regular>0,'city '+city.city+' empty');
  assert.equal(city.settlements,70);
  assert.equal(city.emptySettlements,0);
 }
 for(const area of allWards){
  const n=settlementRegularCount(area);
  assert.ok(n>19,area.name+' ward size '+n);
  assert.ok(identity('local-'+area.i+'-'+area.j+'-0'),area.name);
  assert.ok(identity('local-'+area.i+'-'+area.j+'-'+(n-1)),area.name+' last');
 }
 for(const area of villages){
  const n=settlementRegularCount(area);
  assert.ok(n>19,area.name+' village size '+n);
  assert.ok(n<settlementRegularCount(allWards[area.city*30]),area.name+' denser than ward');
  assert.ok(identity('local-'+area.i+'-'+area.j+'-0'),area.name);
 }
 const wardSizes=allWards.map(settlementRegularCount);
 const villageSizes=villages.map(settlementRegularCount);
 assert.ok(Math.min(...wardSizes)>Math.max(...villageSizes));
 assert.ok(Math.max(...wardSizes)>Math.min(...wardSizes));
});

test('national regular commuters include students and the intermittent pool stays large',()=>{
 const census=nationalCensus();
 assert.ok(census.commuters>=250000, 'commuters '+census.commuters);
 assert.ok(census.workers>0&&census.students>0);
 assert.ok(census.students>=40000,'students '+census.students);
 assert.equal(census.commuters,census.workers+census.students);
 assert.ok(census.intermittent>=100000,'intermittent '+census.intermittent);
 assert.ok(census.pool>=350000);
 assert.ok(INTENTS.includes('commute_school'));
 const area=allWards[0];
 let student=null;
 for(let slot=19;slot<settlementRegularCount(area);slot++){
  const person=identity('local-'+area.i+'-'+area.j+'-'+slot);
  if(person?.student){student=person;break}
 }
 assert.ok(student,'student resident');
 assert.equal(student.job,'学生');
 const morning=locate(map,student,0.5*3600000,[]);
 assert.equal(morning.intent,'commute_school');
 assert.ok(/上学|在校|放学|校园/.test(morning.activity+morning.phase));
 const trace=inspectNpc(map,student.id,0.5*3600000,[]);
 assert.equal(trace.intent,'commute_school');
 const occ=identity(occasionalId(area,0));
 assert.ok(occ?.occasional);
 const outingHours=[];
 for(let h=0;h<24;h+=0.25){
  const q=locate(map,occ,h*3600000,[]);
  if(q&&q.activity!=='在家休息')outingHours.push(h);
 }
 assert.ok(outingHours.length>0,'occasional outing');
 assert.ok(settlementIntermittentCount(area)>0);
});

test('weekday and weekend daily activity stay above the national floor without deaths or NaN',()=>{
 const started=performance.now();
 const series=nationalActivitySeries({days:14,startMs:10*3600000});
 assert.equal(series.series.length,14);
 assert.ok(series.series.some(s=>s.weekend)&&series.series.some(s=>!s.weekend));
 for(const day of series.series){
  assert.ok(day.active>=250000,'day '+day.dayIndex+' active '+day.active);
  assert.ok(Number.isFinite(day.active));
 }
 assert.ok(series.weekdayMin>=250000);
 assert.ok(series.weekendMin>=250000);
 const report=evolvePopulation(map,{days:14,seed:7,startMs:10*3600000,householdLimit:6});
 assert.equal(report.stable.noDeaths,true);
 assert.equal(report.stable.noNaN,true);
 assert.equal(report.stable.agingMonotone,true);
 assert.equal(report.stable.dailyActiveFloor,true);
 assert.equal(report.yearLater.deaths,0);
 assert.equal(report.census.emptySettlements,0);
 const elapsed=performance.now()-started;
 assert.ok(elapsed<20000,'national evolution runtime '+elapsed.toFixed(1)+'ms');
 const tile=map.at(allWards[0].i*width,originY(allWards[0].j));
 const scene=fillScene(map,[tile],'street',[{open:true,crew:[]}],9*3600000,{},ambient(tile,9*72));
 assert.ok(scene.length<=Math.max(40,sceneResidentCap*4+20),'scene exploded '+scene.length);
 console.log(JSON.stringify({
  pool:report.census.pool,regular:report.census.regular,commuters:report.census.commuters,
  workers:report.census.workers,students:report.census.students,intermittent:report.census.intermittent,
  dailyMin:series.minActive,dailyMax:series.maxActive,weekdayMin:series.weekdayMin,weekendMin:series.weekendMin,
  runtimeMs:+elapsed.toFixed(1)
 }));
});

test('same world clock and seed replay identical traces; walking stays slower than street traffic',()=>{
 const p=identity('local-'+wards[0].i+'-'+wards[0].j+'-3');
 const a=locate(map,p,12*3600000,[]),b=locate(map,p,12*3600000,[]);
 assert.deepEqual(a,b);
 assert.deepEqual(inspectActivity(a,12*3600000),inspectActivity(b,12*3600000));
 assert.ok(walkKmh(32)<20);
 assert.ok(capitals.length>=3);
 assert.equal(routinePhase(p,0).index,routinePhase(p,day).index);
});
