import {runInNewContext} from 'node:vm';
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

test('busy reads visibly disable old buttons, settling a read never replays an intent',()=>{
 for(const cid of [undefined,'fixture-confirmed']){
  const d={...data,me:{...data.me},life:{...data.life,generation:1}};
  if(cid===undefined){delete d.me.cid;delete d.me.generation}else d.me.cid=cid;
  const {host,list,rows,calls}=directory(d,0,h=>h.busy=true);
  const note=list.children[1],links=rows.flatMap(row=>row.children[2].children);
  assert.equal(links.length,8);
  assert.equal(note.role,'status');
  for(const pending of [{busy:true},{busy:false,pending:{}},{pending:null,visualReturnPending:true}]){
   Object.assign(host,pending);host.refreshDirectory();
   assert.match(note.textContent,/正在同步/);
   for(const b of links){assert.equal(b.disabled,true);b.onclick()}
   assert.deepEqual(calls,[]);
  }
  host.visualReturnPending=false;host.refreshDirectory();
  assert.deepEqual(calls,[]);
  assert.match(note.textContent,/招聘页/);
  assert.ok(links.every(b=>b.disabled===false));
  links[0].onclick();
  assert.deepEqual(calls.splice(0),[{tab:2,firm:3,sector:3,city:0}]);
  host.trafficFocusEpoch++;host.refreshDirectory();
  assert.match(note.textContent,/重新打开/);
  for(const b of links){assert.equal(b.disabled,true);b.onclick()}
  assert.deepEqual(calls,[]);
 }
});
test('an unverified response can request an ordinary overview only from its original foreground',()=>{
 const part=cut(client,'    if(!updateIndustryControls&&world63OwnerPlay','    appendOccupation(box,false,previousOccupationFocus)');
 const get=(overrides={})=>{
  const calls=[],buttons=[],m={world63OwnerPlay:true,world63ReadOnly:false,sessionRejected:false,
   data,visualReturnScope:data.visualReturnScope,city:0,tab:0,sceneWakeEpoch:4,trafficFocusEpoch:2,
   dialog:{open:true},document:{hidden:false},box:{isConnected:true},sceneWakePending:false,sceneAsleep:false,
   updateIndustryControls:null,pending:null,busy:false,visualReturnPending:false,el:()=>({}),
   button:(_,label,click)=>{const b={label,click};buttons.push(b);return b},
   sync:(...args)=>calls.push(args),watchIndustryControls:()=>{},...overrides};
  runInNewContext(part,m);
  return {m,calls,buttons};
 };
 const ok=get();assert.equal(ok.buttons[0].type,'button');assert.equal(ok.buttons[0].label,'刷新企业目录');
 assert.deepEqual(ok.calls,[]);ok.buttons[0].click();assert.deepEqual(ok.calls,[[]]);
 for(const patch of [{busy:true},{pending:{}},{visualReturnPending:true},{trafficFocusEpoch:3},{sceneWakeEpoch:5},
  {city:3},{tab:2},{sceneAsleep:true},{sceneWakePending:true},{sessionRejected:true},{visualReturnScope:'x'.repeat(64)},
  {dialog:{open:false}},{box:{isConnected:false}},{document:{hidden:true}}]){
  const {m,buttons,calls}=get();Object.assign(m,patch);buttons[0].click();assert.deepEqual(calls,[])
 }
 for(const patch of [{world63OwnerPlay:false},{world63ReadOnly:true},{sessionRejected:true},{city:2},{visualReturnScope:null},
  {data:{...data,paused:true}},{data:{...data,me:null}}])assert.equal(get(patch).buttons.length,0)
});

function overviewAfterHeartbeat(legacy){
 const overview={...data,me:{...data.me},life:{...data.life,generation:1}};
 if(legacy){delete overview.me.cid;delete overview.me.generation}
 const reads=[];
 const {host,list,rows,calls}=directory(overview,0,h=>h.sync=(...args)=>reads.push(args));
 const reload=list.children.find(el=>el.textContent==='刷新企业目录');
 assert.ok(reload);assert.equal(reload.type,'button');assert.equal(reload.hidden,true);
 reload.onclick();assert.deepEqual(reads,[]);
 const {readOnly,visualReturnScope,worldVersion,...body}=overview;
 host.data={...body,me:{...body.me},life:{...body.life},trafficClock:{...body.trafficClock}};
 const links=rows.flatMap(row=>row.children[2].children);
 return {host,list,calls,reads,reload,links,note:list.children[1]}
}
test('a pulse can make the open list stale without re-rendering. An explicit in-place GET never replays a selection',()=>{
 for(const legacy of [false,true]){
  const {host,list,calls,reads,reload,links,note}=overviewAfterHeartbeat(legacy);
  assert.equal(links.length,8);
  for(let i=0;i<2;i++){
   host.busy=true;host.refreshDirectory();
   assert.ok(links.every(b=>b.disabled));assert.equal(reload.disabled,true);
   assert.match(note.textContent,/正在同步/);
   links[0].onclick();reload.onclick();
   host.busy=false;host.refreshDirectory();
   assert.ok(links.every(b=>b.disabled));assert.equal(reload.hidden,false);
   assert.equal(reload.disabled,false);assert.match(note.textContent,/刷新企业目录/);
   assert.equal(list.open,true);assert.equal(host.tab,0);
   for(const b of links)b.onclick();
   assert.deepEqual(reads,[]);assert.deepEqual(calls,[]);
  }
  reload.onclick();assert.deepEqual(reads,[[]]);assert.deepEqual(calls,[]);
  host.busy=true;host.refreshDirectory();reload.onclick();assert.deepEqual(reads,[[]]);
  host.busy=false;list.isConnected=false;host.refreshDirectory();reload.onclick();
  assert.deepEqual(reads,[[]]);assert.deepEqual(calls,[]);
 }
});
test('a stale directory cannot refresh across an account, life, city, foreground, command or clock boundary',()=>{
 for(const legacy of [false,true])for(const change of [
  h=>h.busy=true,h=>h.pending={},h=>h.visualReturnPending=true,h=>h.sessionRejected=true,h=>h.world63ReadOnly=true,
  h=>h.world63OwnerPlay=false,h=>h.document.hidden=true,h=>h.dialog.open=false,h=>h.trafficFocusEpoch++,
  h=>h.sceneWakeEpoch++,h=>h.sceneAsleep=true,h=>h.sceneWakePending=true,h=>h.sceneClock.clear(),
  h=>h.city=3,h=>h.tab=2,h=>h.visualReturnScope='c'.repeat(64),h=>h.data.me.cid='another',
  h=>h.data.me.generation=2,h=>h.data.me.deceased=true,h=>h.data.me.lifeStatus='deceased',
  h=>h.data.me.incident={stage:'dead'},h=>h.data.me=null,h=>h.data.paused=true,h=>h.data.preview=true,
  h=>h.data.trafficClock.paused=true,h=>h.data.readOnly=false,h=>h.data.worldVersion=0,
  h=>h.data.visualReturnScope=null,(_,list)=>list.open=false,(_,list)=>list.isConnected=false
 ]){
  const {host,list,reads,reload,calls}=overviewAfterHeartbeat(legacy);
  host.refreshDirectory();assert.equal(reload.disabled,false);change(host,list);
  reload.onclick();host.refreshDirectory();reload.onclick();
  assert.deepEqual(reads,[],String(change));assert.deepEqual(calls,[]);
 }
});
