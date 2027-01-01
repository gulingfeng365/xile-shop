// Browser-only controls in an isolated, authenticated fixture. No clock
// override, saved position injection, or jump to a station or vehicle.
import assert from 'node:assert/strict';
import {transferAction,compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';
import {railYardGeometry} from '../../../../site/city2d-rebuild-yard.js';
export async function playRail({page,click,act,shot,scene,reload,pin,trialDistrict,db}){
 const commercial=process.argv.includes('--commerce');
 const {lines,yards}=trialDistrict.metro;
 const line=lines.find(l=>l.stations.length===20),origin=line.stations[0],stop=line.stations[2];
 const link=stop.transfers[0],target=lines.find(l=>l.id===link.lineId);
 const yard=railYardGeometry(yards.find(y=>y.feeds.some(f=>f[0]===line.id)),lines);
 const result={revision:pin.revision,steps:[]},stages=async stage=>{
  await page.locator('#game[data-metro-stage="'+stage+'"]').waitFor({state:'visible',timeout:750000});
  const p=await page.locator('#game').evaluate(e=>[e.dataset.mapStop,e.dataset.mapLine,e.dataset.mapRemaining]);
  result.steps.push([stage,...p]);console.log('rail',stage,...p);return p;
 };
 const row=()=>db.prepare('SELECT seq,revision FROM world63_map_journeys_v1').get();
 await scene('street');
 const gate=page.locator('#xlMapStation');
 await gate.waitFor({state:'visible',timeout:30000});
 assert.match(await gate.innerText(),/喜乐城北·1站/);
 await shot('home');await click(gate);
 await page.locator('#game[data-near="'+origin.id+'"][data-route="idle"]').waitFor({timeout:90000});
 await shot('entrance');await click(gate);await stages('enter');await shot('lift');
 assert.equal((await stages('platform'))[0],origin.id);
 const modal=page.locator('#xlRailPanel');
 await act('line-panel');await modal.waitFor();
 const list=modal.locator('.xlRailStops li');
 assert.equal(await list.count(),20);assert.equal(await modal.locator('.xlRailLink').count(),5);
 assert.equal(await modal.locator('li[data-here]').count(),1);
 const fits=()=>modal.evaluate(el=>el.getBoundingClientRect().width<=innerWidth&&
  el.getBoundingClientRect().height<=innerHeight&&[el,...el.querySelectorAll('.xlRailBody,.xlRailTools,.xlRailTabs')]
   .every(e=>e.scrollWidth<=e.clientWidth+1));
 assert.ok(await fits());await shot('stops');
 const seq=row().seq;
 await click(modal.getByText('车辆段与停车库'));
 await modal.locator('canvas').waitFor();
 assert.equal(await modal.locator('option').count(),yard.bays.filter(b=>b.lineId===line.id).length);
 assert.ok(await fits());await shot('yard');
 const range=modal.locator('input'),play=modal.locator('.xlRailPlay');
 const choices=modal.locator('select');
 await choices.selectOption({index:(await modal.locator('option').count())-1});
 assert.match(await modal.locator('.xlRailNote').innerText(),/腾空/);
 await click(play);await page.waitForFunction(()=>Number(document.querySelector('#xlRailPanel input')?.value)>5);
 await click(play);
 assert.ok(Number(await range.inputValue())>0);await range.press('End');
 const walk=modal.getByText('工务通道');
 await click(walk);
 assert.equal(await walk.getAttribute('aria-pressed'),'true');
 await shot('inspection');
 assert.equal(await play.innerText(),'出段演示');
 await click(play);
 await page.waitForFunction(()=>{
  const el=document.querySelector('#xlRailPanel input');return el&&Number(el.value)<Number(el.max)-3;
 });
 await click(play);assert.equal(await play.innerText(),'继续出段');
 assert.equal(seq,row().seq);
 await click(modal.getByText('沿线车站'));
 await click(list.nth(2).getByText('选站'));
 const chosen=page.locator('#xlMapStops');
 await page.waitForFunction(id=>document.querySelector('#xlMapStops')?.value==='choose:'+id,stop.id);
 await reload();await scene('metro');await stages('platform');
 assert.equal(await chosen.inputValue(),'choose:'+stop.id);await shot('selected');
 Object.assign(result,{line:line.name,stops:20,transfers:5,yard:yard.name,bayOptions:yard.bays.length});
 async function ride(service,destination,mark){
  await act('wait');
  await page.waitForFunction(()=>document.querySelector('[data-map-action="board"]')?.disabled===false,
    null,{timeout:compileMetroLine(service).headwayMs+60000});
  const label=await page.locator('[data-map-action="board"]').textContent();
  await act('board');
  if(commercial&&!label.includes('免付')){
   const gate=page.locator('#xlFareGate'),approve=gate.locator('[data-fare-action="approve"]');
   await approve.waitFor({timeout:7000});await shot(mark+'-fare');
   assert((await approve.innerText()).match(/^支付 [1-5] 币 并上车$/));
   assert(await gate.evaluate(r=>r.scrollWidth<=r.clientWidth+1));
   const before=db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n;
   if(mark==='first')assert.equal(before,0);
   await click(approve);
  }
  const before=await stages('ride');
  await shot(mark+'-train');await reload();await scene('metro');const current=await stages('ride');
  assert.equal(current[0],before[0]);assert.equal(current[1],service.id);
  assert.ok(Number(current[2])<=Number(before[2]));
  await page.waitForFunction(()=>document.querySelector('[data-map-action="alight"]')?.disabled===false,
   null,{timeout:Math.max(0,Number(before[2]))*1000+90000});
  await act('alight');assert.equal((await stages('platform'))[0],destination.id);
 }
 if(!process.argv.includes('--brief')){
  await ride(line,stop,'first');await shot('change');
  await act(transferAction(link.lineId,link.stationId));
  const before=await stages('transfer');await shot('passage');
  await reload();await scene('metro');const mid=await stages('transfer');await shot('resumed');
  assert.ok(Number(mid[2])<=Number(before[2]));
  const arrived=await stages('platform');
  assert.deepEqual(arrived.slice(0,2),[link.stationId,target.id]);
  const dest=target.stations[7];
  await chosen.selectOption('choose:'+dest.id);
  await page.waitForFunction(name=>document.querySelector('[data-map-action="wait"]')?.textContent.includes(name),dest.name);
  await ride(target,dest,'second');
  await act('exit');const exiting=await stages('exit');
  await scene('street',Number(exiting[2])*1000+60000);await shot('arrival');
  const street=await page.locator('#game').evaluate(el=>[Number(el.dataset.x),Number(el.dataset.y)]);
  assert.ok(Math.hypot(street[0]-dest.point[0],street[1]-dest.point[1])<1);
  await reload();await scene('street');
  assert.deepEqual(await page.locator('#game').evaluate(el=>[Number(el.dataset.x),Number(el.dataset.y)]),street);
  result.arrival=dest.name;
  if(commercial){
   const totals=db.prepare('SELECT COUNT(*) n,SUM(metres) m,SUM(paid) p FROM world63_transit_tickets_v1').get();
   assert.equal(totals.n,2);assert.equal(totals.p,Math.min(5,Math.ceil(totals.m/10000)));
   assert.equal(db.prepare("SELECT deposit FROM bank_accounts WHERE user_id='one'").get().deposit,300-totals.p);
   await click(page.locator('#xlStreetSign'));
   const q=page.locator('#xlCityGuide');
   await click(q.locator('[data-place-action="tab-2"]'));
   await q.locator('.xl-card progress').waitFor({timeout:10000});
   assert.equal(await q.locator('.xl-card progress').getAttribute('value'),String(totals.p));
   await shot('bills');result.fares=totals;
  }
 }
 result.persisted=row();assert.equal(result.persisted.revision,pin.revision);return result;
}
