import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {apricotShortBus,apricotShortSpecs} from '../site/city2d-apricot-short-bus.js';
import {sharedBusBeat,sharedBusTimetable} from '../site/city2d-bus-shared-timetable.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const view=source.slice(source.indexOf(' const bus=silverTraffic(leg.route),canBoard='),source.indexOf('\n}\nfunction matchingBusLine('));
test('a real Apricot service losing its ground certificate does not look like an available vehicle',()=>{
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const spec=apricotShortSpecs.find(s=>s.name==='杏花北苑 4 路');assert.ok(spec);
 const registry=apricotShortBus({specs:[spec]});
 for(let n=0;n<300&&registry.services(w).length<2;n++)registry.pump(w,{x:7898820,y:8364449,budgetMs:500,maxSteps:32});
 const plan=registry.services(w).find(l=>l.from==='杏花北苑');assert.ok(plan);
 const phase=sharedBusBeat*6+sharedBusTimetable[spec.key].offset+20;
 const leg={...plan,route:plan.line.route,planned:plan};
 const busBoard={hidden:true},busCancel={hidden:true},notices=[];
 let clockIssue='', maskSample=false, attempted=0;
 const evalView=runInNewContext('()=>{'+view+'}',{
  leg,busBoard,busCancel,autoTrip:{state:'wait',leg:plan},pocketModalOpen:()=>false,$:()=>null,w,world:w,
  society:{trafficTime:()=>phase,boardingIssue:()=>clockIssue},matchingBusLine:l=>registry.services(w)
   .find(q=>q.line.route===l.line.route&&q.from===l.from&&q.to===l.to)?.line,
  civicValidation:{nextArrival:()=>null},getSilverRightRoute:()=>null,getApricotRoute:()=>null,
  silverRightBus:{key:'unrelated'},silverRightNextArrival:()=>null,world63OwnerPlay:true,
  apricotBus:{key:'unrelated'},civicFeeder:{key:'unrelated'},apricotLocal:registry,
  qingheBus:{nextArrival:()=>null},regionalBus:{nextArrival:()=>null},campusFederalValidation:{nextArrival:()=>null},
  xuelinValidation:{nextArrival:()=>null},label:t=>notices.push(t),
  silverTraffic:key=>maskSample?null:registry.at(w,phase,key),canEnterSilver:bus=>bus?.atStop===leg.from&&bus?.nextStop===leg.to,
  enterSilverBus:()=>{attempted++;return false}
 });
 evalView();assert.match(notices.at(-1),/停稳开门/);assert.equal(attempted,1);
 maskSample=true;evalView();assert.doesNotMatch(notices.at(-1),/暂未重新核实/);assert.equal(attempted,1);
 maskSample=false;const r=w.busGroundRevision();w.busGroundRevision=()=>r+1;evalView();
 assert.match(notices.at(-1),/暂未重新核实，不会自动上车/);assert.equal(busBoard.hidden,true);
 assert.equal(busCancel.hidden,false);assert.equal(attempted,1);
 clockIssue='正式世界已暂停';evalView();assert.equal(notices.at(-1),clockIssue);
});
