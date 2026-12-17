import test from 'node:test';
import assert from 'node:assert/strict';
import {drawStreetLight,installStreetLights,onRoad,streetLightPoints} from '../site/city2d-streets.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {anchors,coreX,coreY,streetTop} from '../site/city2d-grid.js';
import {blocker} from '../site/city2d-geometry.js';
const fixture=(ext={})=>({x:0,y:0,dy:160,key:44,boxes:[],...ext});

test('both urban road axes get real posts but none inside lanes or walk band centres',()=>{
 const a=fixture({place:{bend:31,city:0},boxes:[[522,329,9,20]]});
 const first=installStreetLights(a);
 assert.ok(first.length>=7);
 assert.equal(first,installStreetLights(a));
 assert.ok(first.some(q=>q.y<430)&&first.some(q=>q.y>460));
 assert.ok(first.some(q=>q.y<225)&&first.some(q=>q.y>640));
 assert.ok(!a.boxes.some(b=>b.join(',')==='522,329,9,20'));
 for(const f of first){
  assert.ok(!onRoad(a,f.x,f.y));
  assert.deepEqual(f.base,[f.x-3,f.y-4,6,8]);
 }
});

test('daytime fixture, nighttime bulb and camera-space ground pool share an anchor',()=>{
 const q=installStreetLights(fixture())[0];
 const draw=(night)=>{
  const values=[],ctx=new Proxy({}, {get(o,k){return k==='fillRect'?
   (...args)=>values.push([o.fillStyle,...args]):typeof o[k]==='string'?o[k]:()=>{}}});
  drawStreetLight(ctx,q,32,50,night);
  return values
 };
 const down=draw(false),up=draw(true);
 assert.deepEqual(down.at(-1),['#e8d7aa',5,-q.height+3,14,3]);
 assert.deepEqual(up.at(-1),['#ffd984',5,-q.height+3,14,3]);
 assert.deepEqual(streetLightPoints(q,32,50,0),{ground:[32,50],bulb:[44,54.5-q.height]});
 const theta=Math.PI/2;
 const {ground,bulb}=streetLightPoints(q,32,50,theta);
 assert.deepEqual(ground,[32,50]);assert.equal(Math.round(bulb[1]),38);
 assert.ok(bulb[0]<ground[0]);
});

test('rural density is deliberate; no fixtures in a lake, open track or main lanes',()=>{
 assert.equal(installStreetLights(fixture({rural:true})).length,0);
 assert.equal(installStreetLights(fixture({rural:true,roadTier:2})).length,2);
 assert.equal(installStreetLights(fixture({lake:true})).length,0);
 assert.equal(installStreetLights(fixture({harbor:true})).length,0);
 const trunk=fixture({avenue:{tram:true,edge:-1},footwayRail:[(x,y)=>x<=200||x>=300]});
 const tr=installStreetLights(trunk);
 assert.ok(tr.length>=4);
 assert.ok(tr.every(q=>!onRoad(trunk,q.x,q.y)&&(q.x<=200||q.x>=300)));
});

test('actual generated cores illuminate; every exact pole base blocks as metal',()=>{
 const w=expand(region(simulate(12)),12,()=>{});
 const home=w.at(coreX+200,coreY+200);
 assert.ok(home.streetLights.length>=6);
 let tested=0,posts=0;
 for(const b of [home,...anchors.map(([i,j])=>w.at(i*840+1,streetTop(j)+3))]) {
  if(!b?.streetLights?.length)continue;
  tested++;
  for(const l of b.streetLights){
   assert.equal(blocker('street',b.x+l.x,b.y+l.y,w),'metal',JSON.stringify([b.key,l]));
   assert.ok(!onRoad(b,b.x+l.x,b.y+l.y));
   posts++;
  }
 }
 assert.ok(tested>=20);assert.ok(posts>=175);
 console.log(JSON.stringify({litCoreTiles:tested,posts,home:home.streetLights.length}));
});
