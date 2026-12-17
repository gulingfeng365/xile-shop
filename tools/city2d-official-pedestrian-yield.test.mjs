import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {region,simulate,width,originY}=await import('../site/city2d-region.js');
const {expand}=await import('../site/city2d-roam.js');
const {outsideCrowd,ambientStreetYield}=await import('../site/city2d-crowd.js');
const {blocker}=await import('../site/city2d-geometry.js');
const {pedestrianRoadPlace}=await import('../site/city2d-streets.js');
const world=expand(region(simulate(0)),0,()=>{});
function actual(i,j,sec,id){
 const tile=world.at(i*width,originY(j));
 const p=outsideCrowd(tile,sec*1000,13,false,true).find(q=>q.id===id);
 assert.ok(p);return {p,tile}
}
test('Joy City depot: a stopped street actor is no longer bumped from pavement into the traffic lane',()=>{
 const {p,tile}=actual(9399,11597,0,'241573312-7');
 assert.equal(p.step,0);
 assert.equal(pedestrianRoadPlace(tile,p.x,p.y),null);
 assert.equal(pedestrianRoadPlace(tile,p.x+28,p.y),'road');
 assert.equal(ambientStreetYield(p,p.x-2,p.y,world),p.x);
});
test('Yunling depot: a real moving buyer can give way on clear pavement but cannot cross into a wall',()=>{
 const {p,tile}=actual(10286,6774,170,'141115932-10');
 assert.ok(p.ambientWalking&&p.step!==0);
 assert.ok(blocker('street',p.x-28,p.y,world,true),'old offset put them into a painted obstacle');
 const safe=ambientStreetYield(p,p.x+2,p.y,world);
 assert.ok(safe<=p.x&&p.x-safe<=12);
 assert.ok(!blocker('street',safe,p.y,world,true));
 assert.equal(pedestrianRoadPlace(tile,safe,p.y),null);
 const open=ambientStreetYield(p,p.x-2,p.y,world);
 assert.ok(open>p.x&&open<=p.x+12);
 assert.equal(ambientStreetYield({...p,activity:'候车'},p.x-2,p.y,world),p.x);
 assert.equal(ambientStreetYield(p,p.x-40,p.y,world),p.x);
});
test('only the formal outdoor draw path uses the safe yielding policy',()=>{
 const app=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 assert.match(app,/world63OwnerPlay&&!indoor\(\)\)\{p\.x=ambientStreetYield\(p,x,y,world\)/);
 assert.match(app,/pedestrianRoadPlace\(world\.at\(x,y\),x,y\)/);
});
