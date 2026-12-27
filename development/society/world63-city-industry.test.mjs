import test from 'node:test';
import assert from 'node:assert/strict';
process.env.CITY_NATIONAL='1';
const {create,act,view}=await import('./model.mjs');
const {cut,client,pilotOrders,verifyDirectory,directory}=await import('./world63-city-industry-fixture.mjs');
const {address}=await import('../../site/city2d-jobs.js');
const now=1700000000000,world=create(now);
act(world,'fixture',{type:'shop',firm:6,price:18});
Object.assign(world.people.fixture,{cid:'synthetic-directory-test',generation:1});
const data={...view(world,'fixture'),readOnly:true,preview:false,paused:false,worldVersion:1,visualReturnScope:'a'.repeat(64),trafficClock:{paused:false,worldMs:now}};
test('sixteen existing employers, original sector priority, no extra transport or command',()=>{
 const old=JSON.stringify(data);
 for(const order of pilotOrders)assert.equal(verifyDirectory(data,order),4);
 for(let c=0;c<63;c++)if(!pilotOrders.some(([n])=>c===n))assert.equal(directory(data,c).list,undefined);
 const fragment=cut(client,' function cityIndustryDirectory(',' async function loadMunicipalDuty(');
 assert.doesNotMatch(fragment,/fetch\(|sync\(|innerHTML|setTimeout|setInterval|localStorage|sessionStorage|document.cookie|\.cash|\.debt|\.account|\.uid/);
 assert.equal(client.split('cityIndustryDirectory(box,industryExpanded)').length,2);
 assert.match(client,/const industryExpanded=tab===0&&!!body.querySelector/);
 assert.ok(JSON.stringify(data)===old);
});
test('no panel for paused, uncertain, unvalidated or rejected snapshots',()=>{
 for(const overrides of [{preview:true},{readOnly:false},{paused:true},{worldVersion:0},{worldVersion:'1'},{me:null},{visualReturnScope:'mismatch'},{trafficClock:{paused:true,worldMs:now}},{trafficClock:null},{firms:[]}]){
  const {list}=directory({...data,...overrides},0);assert.equal(list,undefined)
 }
 for(const overrides of [{world63OwnerPlay:false},{world63ReadOnly:true},{sessionRejected:true},{tab:1},{sceneAsleep:true},{sceneWakePending:true},{visualReturnScope:'d'.repeat(64)}]){
  assert.equal(directory(data,0,h=>Object.assign(h,overrides)).list,undefined)
 }
 assert.equal(directory(data,0,h=>{h.document.hidden=true}).list,undefined);
 assert.equal(directory(data,0,h=>{h.dialog.open=false}).list,undefined);
 assert.equal(directory(data,0,h=>{h.expanded=false}).list.open,false)
});
test('old controls do not navigate after identity, epoch, clock, page, version, city or snapshot changes',()=>{
 const changes=[h=>h.city=3,h=>h.tab=2,h=>h.busy=true,h=>h.pending={},h=>h.visualReturnPending=true,h=>h.trafficFocusEpoch++,h=>h.sceneWakeEpoch++,
  h=>h.sceneClock.clear(),h=>h.document.hidden=true,h=>h.dialog.open=false,h=>h.data={...h.data},h=>h.data.me.cid='changed',h=>h.data.me.generation++,
  h=>h.data.worldVersion++,h=>h.data.paused=true,h=>h.sessionRejected=true,h=>h.visualReturnScope=null,h=>h.data.firms[3]={...h.data.firms[3]},
  (_,list)=>list.open=false,(_,list)=>list.isConnected=false];
 for(const change of changes){
  const d={...data,firms:[...data.firms],me:{...data.me}};
  const {host,list,rows,calls}=directory(d,0);change(host,list);
  for(const button of rows[0].children[2].children)button.onclick();
  assert.deepEqual(calls,[],String(change))
 }
});
test('no inferred openings, invented stock or misattributed business branches',()=>{
 const sample=patch=>{const firms=[...data.firms];firms[3]={...firms[3],...patch};return directory({...data,firms},0).rows};
 for(const patch of [{city:3},{sector:7},{open:undefined},{name:''},{hiring:1},{sealed:'0'},{sites:[8]}]){
  assert.deepEqual(sample(patch).map(r=>r.dataset.industry),['8','7','11'])
 }
 for(const [patch,status] of [[{open:false},'停业'],[{sealed:3},'查封中'],[{hiring:false},'暂停招聘']]){
  assert.equal(sample(patch)[0].children[1].textContent,status)
 }
 for(const stock of [undefined,NaN,-1,'5']){
  const firms=[...data.firms];firms[8]={...firms[8],stock};
  assert.doesNotMatch(directory({...data,firms},0).rows[1].children[1].textContent,/库存/)
 }
});
test('all sixteen sector doors resolve through the real national destination finder',async t=>{
 const {region,simulate,width,originY}=await import('../../site/city2d-region.js');
 const {expand}=await import('../../site/city2d-roam.js');
 const {coreX,coreY}=await import('../../site/city2d-grid.js');
 const {blocker,streetStops}=await import('../../site/city2d-geometry.js');
 const {pedestrianRoadPlace}=await import('../../site/city2d-streets.js');
 const {civicDestination}=await import('../../site/city2d-destination-search.js');
 const map=region(simulate(0));map.at(coreX,coreY).stops={...streetStops};expand(map,0,()=>{});
 const lookup=(i,j)=>map.at(i*width,originY(j)),walkable=(x,y)=>!blocker('street',x,y,map,true);
 const streetPlace=(x,y)=>pedestrianRoadPlace(map.at(x,y),x,y),options={lookup,walkable,streetPlace,approximate:true};
 const points=new Set(),approximate=[];
 for(const [city,...sectors] of pilotOrders)for(const k of sectors){
  const target=address(city,k),place=civicDestination(target,options);
  assert.equal(place?.id,target.id,target.id);
  assert.equal(place.name,target.name);assert.ok(walkable(...place.point));points.add(place.point.join(','));
  if(place.approximate)approximate.push(target.id)
 }
 assert.equal(points.size,16);t.diagnostic(JSON.stringify({mapped:points.size,approximate}))
});
test('only active first-life records with an absent CID and the same authoritative receipt may use legacy navigation',()=>{
 const noId=()=>{const copy={...data,me:{...data.me},life:{...data.life,generation:1}};delete copy.me.cid;delete copy.me.generation;return copy};
 const legacy=noId();
 for(const order of pilotOrders)assert.equal(verifyDirectory(legacy,order),4);
 for(const fields of [{cid:null},{cid:''},{cid:17},{generation:0},{generation:2},{generation:null},{lifeStatus:'deceased'},{deceased:true},{incident:{stage:'dead'}}]){
  const d=noId();Object.assign(d.me,fields);assert.equal(directory(d,0).list,undefined,JSON.stringify(fields))
 }
 for(const fields of [{preview:true},{readOnly:false},{visualReturnScope:null},{visualReturnScope:'bad'},{worldVersion:0},{life:{generation:2}},{me:null}]){
  assert.equal(directory({...legacy,...fields},0).list,undefined,JSON.stringify(fields))
 }
 for(const overrides of [{world63OwnerPlay:false},{world63ReadOnly:true},{sessionRejected:true},{sceneAsleep:true},{sceneWakePending:true},{visualReturnScope:'e'.repeat(64)}]){
  assert.equal(directory(legacy,0,h=>Object.assign(h,overrides)).list,undefined)
 }
 const changes=[h=>h.sessionRejected=true,h=>h.world63OwnerPlay=false,h=>h.data.me.cid='another',h=>h.data.life.generation=2,
  h=>h.sceneWakeEpoch++,h=>h.trafficFocusEpoch++,h=>h.visualReturnScope=null,h=>h.data.visualReturnScope=null,h=>h.data={...h.data},
  h=>h.busy=true,h=>h.pending={},h=>h.visualReturnPending=true,h=>h.dialog.open=false,h=>h.document.hidden=true,h=>h.tab=2,h=>h.city=3];
 for(const change of changes){
  const {host,rows,calls}=directory(noId(),0);change(host);
  for(const b of rows[0].children[2].children)b.onclick();assert.deepEqual(calls,[],String(change))
 }
});
