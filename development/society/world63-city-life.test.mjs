import {test} from 'node:test';
import assert from 'node:assert/strict';

process.env.CITY_NATIONAL='1';
const {create,advance,view,quote}=await import('./model.mjs');
const {sandbox,guest}=await import('./preview.mjs');
const {processWorld}=await import('./worker.mjs');
const {readState,writeState}=await import('./storage.mjs');
const {publish}=await import('./world63-city-government.mjs');
const {cityReport}=await import('./world63-city-report.mjs');
const {administer,pilotCities,offer}=await import('./world63-city-business.mjs');
const {advanceFlows,cityJourneys}=await import('./world63-city-flow.mjs');
const {identity,locate,routineScene,routinePhase,gatheringSite,canReachMeeting,second,nearbyRoutineReply}=await import('../../site/city2d-routine.js');
const {simulate,region}=await import('../../site/city2d-region.js');
const {expand}=await import('../../site/city2d-roam.js');
const {blocker}=await import('../../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../../site/city2d-streets.js');
const {byCity,totals}=await import('../../site/city2d-employment.js');
const {wards}=await import('../../site/city2d-atlas.js');
const world=()=>expand(region(simulate(0)),0,()=>{});
const map=world();
const cash=s=>s.treasury+s.npcs.reduce((a,n)=>a+n.funds,0)+s.firms.reduce((a,f)=>a+f.cash,0);
const morning=()=>create(72*second);
const to=(s,t)=>advance(s,t*second,new Map(),{cityLife:true});
function projection(s){
 const data=view(s,'guest',pilotCities);
 cityReport(s,data,pilotCities);
 return data;
}

test('same two workers read, reply, walk, wait and pay exactly once at the mapped cinema',()=>{
 const s=morning(),total=cash(s),p=identity('civic-11'),q=identity('civic-16');
 const a=s.npcs[p.index],b=s.npcs[q.index];
 to(s,162);
 assert.equal(a.phone.booking.status,'sent');
 assert.equal(b.phone.messages[0].readAt,undefined);
 assert.equal(a.plan.meeting,undefined);
 to(s,185);
 assert.equal(b.phone.booking.status,'accepted');
 assert.ok(b.phone.messages[0].readAt>b.phone.messages[0].at);
 assert.equal(b.phone.article.via,p.id);
 assert.equal(b.civicApproval,52);
 const data=projection(s),client=world();
 client.syncFronts(data.firms);
 let prior;
 for(let t=200;t<=270;t+=2){
  const pos=locate(client,p,t*second,data.firms);
  assert.equal(pos.room,'street');
  assert.ok(!blocker(pos.room,pos.x,pos.y,client,true));
  assert.equal(pos.destination,'商业中心电影院');
  if(prior)assert.ok(Math.hypot(pos.x-prior.x,pos.y-prior.y)<120);
  prior=pos;
 }
 assert.match(prior.activity,/等朋友/);
 assert.equal(a.lastOuting,undefined);
 to(s,288);
 const taxes=()=>Object.values(s.cityLife.districts).reduce((sum,d)=>sum+d.taxes,0);
 const funds=[a.funds,b.funds],firm=s.firms[11],before=[firm.cash,s.treasury,taxes()];
 to(s,289);
 assert.equal(a.phone.booking.status,'visited');
 assert.deepEqual([a.funds,b.funds],funds.map(x=>x-15));
 assert.equal(firm.cash,before[0]+27);
 assert.equal(s.cityLife.districts[0].venues[2].lastSale.tax,3);
 assert.equal(s.treasury-before[1],taxes()-before[2]);
 assert.equal(a.lastOuting.at,b.lastOuting.at);
 assert.equal(a.lastOuting.plot,b.lastOuting.plot);
 assert.equal(a.social[q.id].affinity,1);
 assert.equal(b.social[p.id].affinity,1);
 assert.equal(cash(s),total);
 const live=projection(s),tile=client.at(prior.x,prior.y);
 const people=routineScene(client,[tile],'street',live.firms,s.now).filter(w=>[p.id,q.id].includes(w.id));
 assert.equal(people.length,2);
 assert.equal(new Set(people.map(w=>w.id)).size,2);
 assert.ok(people.every(w=>w.activity==='聊电影'));
 assert.notEqual(people[0].reply,people[1].reply);
 assert.equal(nearbyRoutineReply(client,p,s.now,live.firms,{},people[0]),people[0].reply);
 assert.equal(client.venues.get(a.lastOuting.plot).name,'商业中心电影院');
 assert.equal(live.firms[2].crew[1].phone,undefined);
 assert.equal(live.firms[2].crew[1].civicApproval,undefined);
 const saved=JSON.stringify(s.cityLife);
 to(s,289);
 assert.equal(JSON.stringify(s.cityLife),saved);
 assert.equal(cash(s),total);
 const sparse=morning();to(sparse,289);
 assert.deepEqual(sparse.cityLife,s.cityLife);
 assert.deepEqual(sparse.npcs[11],a);
});

test('unavailable friend, insufficient funds, closure, repricing or a missed deadline cannot charge either friend',()=>{
 for(const reason of ['decline','closed','short','price','absent','stock']){
  const s=morning();
  to(s,162);
  const goods=['price','stock'].includes(reason),a=s.npcs[goods?21:11],b=s.npcs[goods?26:16];
  if(reason==='decline')b.energy=1;
  to(s,185);
  if(reason==='decline'){
   assert.equal(a.phone.booking.status,'declined');
   assert.ok(!a.plan.meeting&&!b.plan.meeting);
   continue;
  }
  to(s,goods?285:288); // Sample after any regular wages, just before arrival.
  const vendor=s.firms[goods?6:11];
  if(reason==='closed')vendor.sealed=101;
  if(reason==='short')b.funds=1;
  if(reason==='price')vendor.stock=2;
  if(reason==='stock')vendor.stock=1;
  if(reason==='absent')b.knockedOutUntil=340*second;
  const before=[a.funds,b.funds,vendor.stock];
  to(s,goods?287:335);
  assert.deepEqual([a.funds,b.funds],before.slice(0,2),reason);
  if(goods)assert.equal(vendor.stock,before[2]);
  assert.equal(a.phone.booking.status,reason==='absent'?'missed':'unavailable');
  assert.equal(a.lastOuting,undefined);
  assert.equal(b.lastOuting,undefined);
 }
});

test('four distinct quarters use 24 actual retail parcels and separate places off the road',()=>{
 const s=morning();to(s,72);
 const seen=new Set(),client=world(),data=projection(s);
 client.syncFronts(data.firms);
 for(const city of pilotCities){
  const d=s.cityLife.districts[city];
  assert.equal(data.firms[city*12].citySummary.industry,({0:3,3:11,12:7,15:8})[city]);
  assert.equal(d.venues.length,6);
  assert.equal(d.registrations,6);
  assert.ok(d.venues.some(v=>v.contract.type==='购买'));
  assert.ok(d.venues.some(v=>v.contract.type==='租赁'));
  for(const v of d.venues){
   const site=gatheringSite(client,city,v.block);
   assert.equal(site.plot,v.plot);
   assert.ok(!seen.has(site.plot));seen.add(site.plot);
   if(v.kind==='公园')assert.equal(site.scenery,'pocket-park');
   assert.deepEqual(site.places,gatheringSite(map,city,v.block).places);
   for(const [x,y] of site.places){
    assert.equal(pedestrianRoadPlace(client.at(x,y),x,y),null);
    assert.ok(!blocker('street',x,y,client,true));
   }
  }
  const ktv=d.venues.find(v=>v.kind==='KTV');
  assert.equal(ktv.capacity,2);
  assert.equal(offer(s,ktv,17*3600000,quote).price,20); // 01:00
  assert.equal(offer(s,ktv,18*3600000,quote),undefined);
 }
 assert.equal(seen.size,24);
 for(const city of pilotCities)for(const [sector,kind] of [[3,'写字楼'],[7,'工厂'],[8,'仓库']]){
  const lot=client.venues.get('district-'+city+'-'+sector);
  assert.equal(lot.sector,sector);
  assert.equal(lot.name,data.firms[city*12+sector].name+' · '+kind);
 }
 assert.equal(new Set(pilotCities.map(city=>data.firms[city*12].cityVenues.map(v=>v.kind).join())).size,4);
 client.syncFronts(s.firms);
 assert.equal(client.venues.get(data.firms[0].cityVenues[0].plot).name,'文庙茶楼');
});

test('all 24 frontages have marked outbound walks and routes home for every block',()=>{
 const client=world(),s=morning();to(s,72);
 const {firms}=projection(s);client.syncFronts(firms);
 let crossings=0;
 for(const city of pilotCities){
  const person=identity('civic-'+(city*60+11));
  const start=routinePhase(person,0).time;
  const crew=firms[person.firm].crew[person.slot];
  for(const v of firms[city*12].cityVenues){
   const site=gatheringSite(client,city,v.block);
   assert.equal(new Set(site.places.map(p=>p[0])).size,4);
   const meeting={plot:v.plot,block:v.block,name:v.name,seat:1};
   // Each city has one common shopping stop and six existing homes.
   for(let h=0;h<6;h++){
    const resident=identity('civic-'+(city*60+h*10+1));
    assert.ok(canReachMeeting(client,resident,meeting),v.name+' / '+resident.id);
   }
   crew.plan={visit:'visit',meeting};
   for(const [begin,end] of [[766,834],[915,990]]){
    let previous;
    for(let t=begin;t<end;t+=.25){
     const {room,x,y}=locate(client,person,(t-start+1728)*second,firms);
     assert.equal(room,'street');
     if(previous)assert.ok(Math.hypot(x-previous.x,y-previous.y)<32,v.name);
     previous={x,y};
     assert.ok(!blocker(room,x,y,client,true));
     const tile=client.at(x,y),place=(dx,dy)=>pedestrianRoadPlace(tile,x+dx,y+dy);
     if(place(0,0)==='zebra')crossings++;
     if(place(0,0)!=='road')continue;
     // A stripe terminates just short of the mathematical curb. The only
     // allowed gap has an actual stripe opposite a pavement within 5 px.
     assert.ok([[5,0],[-5,0],[0,5],[0,-5]].some(([dx,dy])=>
      place(dx,dy)==='zebra'&&place(-dx,-dy)===null),v.name+' / '+t);
    }
   }
  }
 }
 assert.ok(crossings>0);
});

test('a blocked departure declines the appointment before reserving any seats',async()=>{
 const {socialEvent}=await import('./world63-city-social.mjs');
 const s=morning(),client=world();to(s,162);
 const people=s.npcs.map((_,i)=>identity('civic-'+i)),a=s.npcs[11],b=s.npcs[16];
 const site=gatheringSite(client,0,3),tile=client.at(...site.places[0]);
 tile.boxes.push([0,0,840,720]);
 const funds=[a.funds,b.funds];
 assert.ok(socialEvent(s,client,people,people[11],181*second,'reply',quote));
 assert.equal(a.phone.booking.status,'declined');
 assert.equal(b.phone.booking.status,'declined');
 assert.ok(!a.plan.meeting&&!b.plan.meeting);
 assert.deepEqual([a.funds,b.funds],funds);
});

test('sparse advancement reaches all six kinds; no duplicate inventory sale, cash creation or extra residents',()=>{
 const s=morning(),before=cash(s);
 to(s,4*288);
 const kinds=new Set();
 for(const d of Object.values(s.cityLife.districts)){
  for(const v of d.venues){
   if(!v.visits)continue;
   kinds.add(v.kind);
   assert.equal(v.visits%2,0);
   assert.ok(v.kind==='公园'?v.sales===0:v.sales>0);
  }
  assert.ok(d.spent<=d.budget);
 }
 assert.equal(kinds.size,6);
 assert.equal(cash(s),before);
 assert.equal(s.npcs.length,s.firms.length*5);
});

test('rent default suspends trading until a separately funded judicial decision; repeat tick is inert',()=>{
 const s=morning();administer(s,map,s.now);
 const d=s.cityLife.districts[0],v=d.venues.find(q=>q.kind==='餐厅');
 const firm=s.firms[v.contract.operator];
 firm.cash=0;s.tick=6;administer(s,map,s.tick*14400000);
 assert.equal(v.status,'争议中');assert.equal(d.cases.length,1);
 assert.equal(d.bulletin.effect,-1);assert.match(d.bulletin.title,/立案/);
 assert.equal(offer(s,v,s.now,quote),undefined);
 s.tick=7;s.firms[2].sealed=1;
 administer(s,map,s.tick*14400000);
 assert.equal(d.cases[0].result,undefined);
 s.tick=8;s.firms[2].sealed=0;firm.cash=6;
 const before=cash(s);
 administer(s,map,s.tick*14400000);administer(s,map,s.tick*14400000);
 assert.equal(d.cases[0].result,'调解补缴');
 assert.equal(v.status,'营业');
 assert.equal(firm.cash,0);
 assert.equal(cash(s),before);
 assert.ok(d.spent<=d.budget);
});

test('move only from the actual seeking pool into a vacant job and available housing; trips return without changing residency',()=>{
 for(const block of ['housing','jobs','cost','none']){
  const s=morning();administer(s,map,s.now);
  const origin=byCity[0][0].id;
  s.labour={};s.seeking={[origin]:1};
  for(const f of s.firms)if(f.city!==3||block==='jobs')f.hiring=false;
  if(block==='housing')wards.forEach(({city},unit)=>{if(city===3)s.people['test-'+unit]={lease:{unit,until:40}}});
  const workers=()=>pilotCities.reduce((sum,i)=>sum+totals(i,s.labour).workers,0);
  const before=workers();
  const prices=f=>block==='cost'&&f.city===3?1000:quote(f);
  advanceFlows(s,prices);advanceFlows(s,prices);
  const d=s.cityLife.districts;
  assert.equal(s.seeking[origin],block==='none'?0:1);
  assert.equal(workers()+s.seeking[origin],before+1);
  assert.equal(d[3].net,block==='none'?1:0);
  assert.equal(Object.values(d).reduce((a,v)=>a+v.net,0),0);
  if(block!=='none')continue;
  assert.deepEqual(new Set(s.cityLife.trips.map(t=>t.purpose)),new Set(['出差','旅游']));
  assert.ok(cityJourneys(s,0).every(q=>q.stage==='去程'));
  assert.equal(d[3].lastArrival.reason,'异地就业');
  s.tick=1;advanceFlows(s,quote);
  assert.ok(d[3].visitors>0);
  assert.ok(cityJourneys(s,0).some(q=>q.to===3&&q.stage==='停留'));
  s.tick=2;advanceFlows(s,quote);
  assert.ok(cityJourneys(s,0).some(q=>q.to===3&&q.purpose==='出差'&&q.stage==='返程'));
  assert.ok(cityJourneys(s,0).some(q=>q.to===3&&q.purpose==='旅游'&&q.stage==='停留'));
  s.tick=5;advanceFlows(s,quote);
  assert.deepEqual(cityJourneys(s,0),[]);
  assert.ok(Object.values(d).every(v=>!v.visitors&&!v.away));
  assert.equal(d[3].net,1);
 }
});

test('a working resident needs a real same-sector opening and sufficient savings over the lease',()=>{
 for(const reason of ['no gain','high moving cost','carrier closed','no private job','eligible']){
  const s=morning();administer(s,map,s.now);
  const prices=f=>f.city!==0?quote(f):f.sector===8&&reason==='high moving cost'?1000:
   f.sector===6&&reason!=='no gain'?24:quote(f);
  if(reason==='carrier closed')s.firms[8].sealed=1;
  for(const f of s.firms)if(f.city!==3||f.sector!==7&&f.sector!==0||reason==='no private job'&&f.sector!==0)f.hiring=false;
  const counts=()=>pilotCities.map(i=>totals(i,s.labour).workers);
  const before=counts(),money=cash(s);
  advanceFlows(s,prices);
  const district=s.cityLife.districts,move=district[0].lastDeparture;
  assert.equal(cash(s),money);
  if(reason!=='eligible'){
   assert.equal(move,undefined,reason);assert.deepEqual(counts(),before);
   continue;
  }
  assert.equal(move.reason,'同业换岗');
  assert.equal(move.toCity,3);
  assert.equal(move.sector,7);
  assert.equal(move.prior,byCity[0].find(row=>row.sector===7).key);
  assert.equal(s.labour[move.prior][1],-1);
  assert.equal(s.labour[move.market][1],1);
  assert.deepEqual(counts().map((n,i)=>n-before[i]),[-1,1,0,0]);
  assert.deepEqual(district[3].lastArrival,move);
  const report=projection(s).firms[3*12].citySummary;
  assert.equal(report.moves[0].fromCity,0);
  assert.equal(report.moves[0].prior,undefined);
 }
});

test('isolated SQLite reads preserve appointment and payment through concurrent refreshes and pause; default stays off',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const user=await guest(env.db);
 let now=72*second,paused=false;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:paused?0:50,paused});
 const poll=()=>processWorld(env,user.id,null,[0]);
 assert.equal((await poll()).firms[0].cityVenues,undefined);
 env.SOCIETY_CITY_LIFE='isolated';
 now=185*second;await poll();
 const db=env.XILE_DB,read=()=>readState(db);
 const saved=await read();
 assert.equal(saved.state.npcs[11].phone.booking.status,'accepted');
 paused=true;await poll();assert.equal((await read()).version,saved.version);
 paused=false;now=295*second;
 const [a,b]=await Promise.all([poll(),poll()]);
 assert.equal(a.account.deposit,2000);
 assert.deepEqual(a.firms[0].cityVenues,b.firms[0].cityVenues);
 const after=await read();
 assert.equal(after.state.cityLife.districts[0].venues[2].visits,2);
 assert.equal(after.state.npcs[11].lastOuting.price,15);
 assert.equal(after.state.npcs[11].social['civic-16'].affinity,1);
 await poll();assert.equal((await read()).version,after.version);
});


test('rival invitations for a two-seat KTV admit one pair, with no charge to the others',()=>{
 const s=morning();to(s,72);
 const d=s.cityLife.districts[0],ktv=d.venues.find(v=>v.kind==='KTV');
 ktv.opens=0;
 for(const v of d.venues)if(v!==ktv)v.status='休业';
 to(s,185);
 const local=s.npcs.slice(0,60);
 const accepted=local.filter(n=>n.phone?.booking?.status==='accepted');
 const declined=local.filter(n=>n.phone?.booking?.status==='declined');
 assert.equal(accepted.length,2);
 assert.notEqual(accepted[0].plan.meeting.seat,accepted[1].plan.meeting.seat);
 assert.ok(declined.length>=2);
 to(s,355);
 assert.equal(ktv.visits,2);assert.equal(ktv.sales,40);
 assert.ok(declined.every(n=>!n.lastOuting&&!n.plan.meeting));
});

test('forwarded local news changes the next outing, friendship and civic opinion',()=>{
 for(const effect of [1,-1]){
  const s=morning();to(s,72);
  const d=s.cityLife.districts[0];
  d.bulletin={...d.bulletin,block:1,title:effect>0?'公园增设树荫':'公园服务争议',effect};
  to(s,720);
  const a=s.npcs[20],b=s.npcs[25];
  assert.equal(a.phone.article.via,'本地新闻');
  assert.equal(b.phone.article.via,'civic-20');
  assert.equal(b.phone.article.title,d.bulletin.title);
  assert.equal(b.civicApproval,50+effect*2);
  assert.equal(b.social['civic-20'].affinity,effect>0?2:1);
  assert.equal(b.lastOuting.place,effect>0?'商业中心公园':'商业中心电影院');
  assert.equal(b.lastOuting.price,effect>0?0:15);
  // News about the park makes it fill up. A later pair reads the same
  // story, but only establishes a contact if they can actually get in.
  const late=s.npcs[45];
  assert.equal(late.phone.article.via,'civic-40');
  assert.equal(late.phone.booking.status,effect>0?'declined':'visited');
  assert.equal(late.lastOuting?.place,effect>0?undefined:'商业中心体育场');
  assert.equal(late.social?.['civic-40']?.affinity,effect>0?undefined:1);
 }
});

test('the inbox keeps the sent edition across SQLite snapshots and counts each reader once without exposing them',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 env.SOCIETY_CITY_LIFE='isolated';
 let now=72*second;
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const user=await guest(env.db),db=env.XILE_DB;
 const poll=()=>processWorld(env,user.id,null,[0]);
 await poll();now=162*second;
 const sent=(await poll()).firms[0].citySummary;
 assert.equal(sent.headlines[0].forwarded,0);
 assert.equal(sent.headlines[0].direct,sent.readership.readers);
 const {state,version,previous}=await readState(db);
 const d=state.cityLife.districts[0],saved=state.npcs[16].phone.messages[0].shared;
 assert.deepEqual(Object.keys(saved).sort(),['at','block','edition','effect','title']);
 assert.equal(saved.title,d.bulletin.title);
 // Change both the publisher and the sender's screen before the guest opens
 // their copy. No receipt or personal reading state should travel with it.
 publish(state,d,now,d.venues[1],'临时休业',-1);
 state.npcs[11].phone.article={...d.bulletin,via:'本地新闻',readAt:now};
 await db.batch(writeState(db,state,version+1,previous));
 now=185*second;
 const [one,two]=await Promise.all([poll(),poll()]);
 const info=one.firms[0].citySummary;
 assert.deepEqual(info,two.firms[0].citySummary);
 assert.equal(info.headlines[0].forwarded,0);
 assert.equal(info.headlines[1].forwarded,4);
 assert.deepEqual(info.readership,{sample:60,readers:8,approval:50.3});
 const after=await readState(db),guestNpc=after.state.npcs[16];
 assert.equal(guestNpc.phone.article.title,saved.title);
 assert.equal(guestNpc.phone.article.via,'civic-11');
 assert.equal(guestNpc.civicApproval,52);
 assert.doesNotMatch(JSON.stringify(info),/messages|civic-|holder|readAt|civicApproval/);
 assert.deepEqual((await poll()).firms[0].citySummary,info);
 assert.equal((await readState(db)).version,after.version);
});

test('yesterday’s expired article is neither forwarded nor used for a new invitation',()=>{
 const s=morning();to(s,72);
 const d=s.cityLife.districts[0];
 d.bulletin.at-=86400000;
 to(s,185);
 assert.equal(s.npcs[16].phone.messages[0].shared,undefined);
 assert.equal(s.npcs[16].phone.article,undefined);
 assert.equal(s.npcs[16].civicApproval,undefined);
 assert.equal(projection(s).firms[0].citySummary.readership.readers,0);
});

test('friends can return an invitation the next day without a second charge or duplicate reply',()=>{
 const s=morning(),a=s.npcs[11],b=s.npcs[16];
 to(s,295);
 assert.equal(a.phone.booking.host,11);
 assert.equal(b.lastOuting.place,'商业中心电影院');
 to(s,1728+162);
 assert.equal(a.phone.booking.host,16);
 assert.equal(a.phone.messages[0].from,'civic-16');
 assert.equal(a.phone.messages[0].readAt,undefined);
 to(s,1728+185);
 assert.equal(a.phone.article.via,'civic-16');
 assert.equal(a.phone.booking.status,'accepted');
 assert.equal(b.phone.messages.filter(m=>m.at>=b.phone.booking.at).length,1);
 to(s,1728+295);
 assert.equal(b.lastOuting.place,'商业中心体育场');
 assert.deepEqual(a.lastOuting,b.lastOuting);
 assert.equal(a.social['civic-16'].affinity,2);
 assert.equal(b.social['civic-11'].affinity,2);
 const last=JSON.stringify([a.lastOuting,b.lastOuting,a.phone,b.phone]);
 to(s,1728+340);
 assert.equal(JSON.stringify([a.lastOuting,b.lastOuting,a.phone,b.phone]),last);
});

test('formal worlds ignore an accidentally supplied simulation option',()=>{
 const s=morning();
 advance(s,185*second,new Map(),{cityLife:true,formalWorld63:true});
 assert.equal(s.cityLife,undefined);
 assert.ok(s.npcs.every(n=>!n.phone?.booking&&!n.plan?.meeting));
});

test('attendance follows the street clock and scoped roster, apart from historical receipts',()=>{
 const s=morning(),client=world(),p=identity('civic-11');
 function cinema(t){
  to(s,t);
  const data=projection(s);
  client.syncFronts(data.firms);
  const sign=data.firms[0].cityVenues.find(v=>v.kind==='电影院');
  assert.equal(sign.price,15);
  assert.ok(!Object.hasOwn(sign,'peer')&&!Object.hasOwn(sign,'guests'));
  return {sign,person:locate(client,p,s.now,data.firms)};
 }
 const phone=cinema(185);
 assert.equal(phone.person.checkingPhone,true);
 assert.equal(phone.sign.live.here,0);
 assert.deepEqual(cinema(215).sign.live,{here:0,walking:2,waiting:0});
 const waiting=cinema(280);
 assert.deepEqual(waiting.sign.live,{here:2,walking:0,waiting:2});
 assert.equal(waiting.sign.visits,0);
 const arrival=cinema(295);
 assert.equal(arrival.sign.visits,2);
 assert.deepEqual(arrival.sign.live,{here:2,walking:0,waiting:0});
 const other=view(s,'guest',[3]);cityReport(s,other,[3]);
 assert.equal(other.firms[0].cityVenues[2].live,undefined);
 s.npcs[16].knockedOutUntil=325*second;
 assert.equal(cinema(306).sign.live.here,1);
 const departed=cinema(350);
 assert.equal(departed.person.outing,undefined);
 assert.deepEqual(departed.sign.live,{here:0,walking:0,waiting:0});
 assert.equal(departed.sign.visits,2);
});

test('only a present, uninterrupted and nearby pair can alternate public dialogue',async()=>{
 const {streetConversation}=await import('../../site/city2d-everyday.js');
 const s=morning(),client=world();to(s,295);
 const data=projection(s);
 client.syncFronts(data.firms);
 const [a,b]=[11,16].map(index=>locate(client,identity('civic-'+index),s.now,data.firms));
 const {x,y}=a,at=a.outing.metAt;
 const line=(t,people=[a,b])=>streetConversation(people,t,x,y)?.speaker.reply;
 assert.equal(line(at-1),undefined);
 assert.equal(line(at),a.reply);
 assert.equal(line(at+3*second),b.reply);
 assert.equal(line(at+7*second),undefined);
 assert.equal(line(at+15*second,[b,a]),a.reply);
 for(const wrong of [{...b,gesture:'back'},{...b,witness:true},{...b,y:y+80},
  {...b,outing:{...b.outing,seat:3}},{...b,outing:{...b.outing,metAt:at-1}},
  {...b,outing:{...b.outing,plot:'other'}}]){
  assert.equal(line(at,[a,wrong]),undefined);
 }
 assert.equal(line(at,[a]),undefined);
 assert.equal(streetConversation([a,b],at,x+500,y),null);
});

test('recurring street invitations share the cinema scene but reactions take priority',async()=>{
 const {streetConversation}=await import('../../site/city2d-everyday.js');
 const {streetInvite}=await import('../../site/city2d-life.js');
 const at=120*second,host={id:'bystander',seed:0,activity:'散步'};
 const pass={...host,speech:streetInvite(host,{},at).line};
 const pair=[0,1].map(seat=>({id:'friend-'+seat,x:seat*15,y:0,reply:'对白'+seat,
  outing:{plot:'cinema',stage:'talking',seat,metAt:at}}));
 const say=(t,lines)=>streetConversation(pair,t,0,0,lines,{})?.speaker.reply;
 assert.equal(say(at,[pass]),'对白0');
 assert.equal(say(at+3*second,[pass]),'对白1');
 assert.equal(say(at+7*second,[pass]),undefined);
 assert.equal(say(at,[{...pass,witness:true}]),undefined);
 assert.equal(say(at,[{...pass,gesture:'back'}]),undefined);
 assert.equal(say(at,[{...pass,speech:'警察，请停下配合。'}]),undefined);
 assert.equal(say(at,[pass,{speech:'你好！'}]),undefined);
});
