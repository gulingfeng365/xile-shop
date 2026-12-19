import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {streetStops} from '../../site/city2d-geometry.js';
import {campusFederalBus as spec} from '../../site/city2d-campus-federal-bus.js';
import {regionalCityBuses,registerRegionalStops} from '../../site/city2d-regional-bus.js';
import {resolveSurveyedBusCurb} from '../../site/city2d-physical-bus.js';
import {transitSize} from '../../site/city2d-vehicles.js';
import {stationaryRoadOverlap} from '../../site/city2d-traffic.js';
import {clearDriveHull,driveSurface,streetDriveBoxes} from '../../site/city2d-drive-ground.js';
import {onRoad} from '../../site/city2d-streets.js';

const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const tileFor=s=>world.at(s.i*width,originY(s.j));
const curbs=spec.stops.map(s=>resolveSurveyedBusCurb(world,s,tileFor(s)));
test('valid static bench curbs are not proof of an operating return bus',()=>{
 assert.deepEqual(curbs.map(p=>[p.id,p.x,p.y]),[
  ['stop-campus-east',7845380,8347164],
  ['stop-campus-federal-northwest',7888670,8342284]
 ]);
 const reader=regionalCityBuses({specs:[spec]}),stops=new Map();
 registerRegionalStops(stops,[spec]);
 assert.equal(stops.get('总统府西北站').busCurb.id,'stop-campus-federal-northwest');
 const at=curbs[1];
 for(let i=0;i<600&&reader.state(world,at.x,at.y)==='validating';i++)reader.pump(world,{...at,budgetMs:8,maxSteps:512});
 assert.equal(reader.state(world,at.x,at.y),'unavailable');
 assert.equal(reader.at(world,0,spec.key),null);
 assert.equal(reader.nextArrival(world,0,spec.key,'总统府西北站'),null);
 assert.equal(reader.platform(world,'总统府西北站',spec.key),null);
 assert.deepEqual(reader.nearby(world,0,at.x,at.y),[]);
});
test('first rejected on-road return sample actually touches a street fixture, not a viewport or door',async()=>{
 const addr=new URL('../../site/city2d-physical-bus.js',import.meta.url);
 let src=readFileSync(addr,'utf8');
 const exact='   if(!clear(p))return null;';
 // Observe the first denial without changing its result, route, or survey.
 assert.equal(src.split(exact).length,2);
 src=src.replace(exact,'   if(!clear(p)){probe.push({from:from.name,to:to.name,k,p});return null;}');
 src="export const probe=[];\n"+src.replace(/from '\.\/([^']+)'/g,(_,path)=>"from '"+new URL(path,addr).href+"'");
 const {probe,compilePhysicalBus}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
 assert.equal(compilePhysicalBus(world,spec),null);
 assert.equal(probe.length,1);
 const [{from,to,k,p:{x,y,angle}}]=probe;
 assert.deepEqual([from,to,k],['总统府西北站','大学路东站',611]);
 assert.ok(Math.abs(x-7883834.365549472)<.00001);assert.ok(Math.abs(y-8342328.139508632)<.00001);
 assert.ok(Math.abs(angle-2.8072872046981203)<.00001);
 const t=world.at(x,y),c=Math.cos(angle),s=Math.sin(angle),[l,b]=transitSize['公交'].slice(0,2).map(v=>v/2);
 assert.equal(t.key,241344179);assert.ok(onRoad(t,x,y));
 const seen=[];
 for(const i of [5-l,0,l-5])for(const j of [6-b,0,b-6]){
  const px=x+i*c-j*s,py=y+i*s+j*c,block=world.at(px,py);
  assert.equal(block.key,t.key);assert.equal(block.water??null,null);
  seen.push(driveSurface(block,px,py))
 }
 assert.equal(seen.filter(p=>p==='paved').length,8);
 assert.equal(seen.filter(p=>p==='sidewalk').length,1);
 const fixture=streetDriveBoxes(t).find(b=>b.slice(0,4).join('/')==='500/346/10/6');
 assert.ok(fixture);
 const [u,v,w,h]=fixture,f={x:t.x+u+w/2,y:t.y+v+h/2,c:1,s:0,halfLength:w/2,halfWidth:h/2};
 assert.ok(stationaryRoadOverlap({x,y,c,s,halfLength:l,halfWidth:b},f));
 assert.equal(clearDriveHull(world,[l,b],x,y,angle),false);
});
