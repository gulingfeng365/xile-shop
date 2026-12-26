import assert from 'node:assert/strict';
import {test} from 'node:test';
import {junctionTraffic,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';

const node={key:'A',x:0,y:0,bars:[75,75],widths:[50,50]};
const car={route:'h100/3/1',axis:0,d:1,x:-146,y:36,angle:0,shape:'sedan',color:'#287bba'};
const rule=(mode,phase)=>(new Map([[node.key,{node,mode,lights:[phase,0]}]]));
const world={at:()=>({x:0,y:-280,dy:0,trees:[],boxes:[]})};
const viewport=(v)=>v.x>-400&&v.x<950&&Math.abs(v.y)<150;
const optics={world,resumeGround:()=>true,footprint:v=>({...roadVehicleFootprint(v),level:'surface'}),isVisible:viewport};
test('one visible ordinary car clears +450 and stays the same after its entrance tile stops submitting rules',()=>{
 const q=junctionTraffic(),animate=createAmbientMotion();
 let last,max=0,lastStillVisible;
 for(let t=0;t<=9000;t+=50){
  const nominal=t===0?[car]:[];
  const rules=t<4000?rule(t<200?'全向停止':'东西放行',t<200?0:2):new Map();
  const poses=animate(q(nominal,rules,t,world,viewport),t,optics);
  const matched=poses.filter(v=>v.route===car.route);
  assert.ok(matched.length<=1,'the same route must not render twice');
  const v=matched[0];
  if(!v){
   if(last)assert.ok(last.x>=930,'visible car vanished at '+last.x);
   continue
  }
  assert.equal(v.color,car.color);
  assert.equal(v.shape,car.shape);
  if(last)assert.ok(v.x>=last.x&&v.x-last.x<=13.001,'trajectory stays bounded and forward');
  if(v.x<900)lastStillVisible=t;
  last=v;max=Math.max(max,v.x)
 }
 assert.ok(max>=930&&lastStillVisible>4000,'continued through and beyond the old materialization radius');
});

import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetTop,localLane} from '../site/city2d-grid.js';
import {installation} from '../site/city2d-junction.js';
import {flows,ordinaryApproachGuard,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {onRoad,roadCenter} from '../site/city2d-streets.js';

test('63-city north bend: the real flowing body stays on the paved lane past the old release mark and is cleared after changing world',t=>{
 const world=region(simulate(0));expand(world,0,()=>{});
 const tile=world.at(8349*840+420,streetTop(10885)+300),node=installation(tile);
 const route='v8349/10885/1',q=junctionTraffic(),animate=createAmbientMotion();
 const foot=v=>({...roadVehicleFootprint(v),level:'surface'});
 const tracked=v=>v.y>node.y-400&&v.y<node.y+840&&Math.abs(v.x-node.x)<160;
 let last,max=0,blockedFrames=0,exits=0;
 for(let i=0;i<16000;i+=50){
  const lights=i<6250?[0,0]:[0,2];
  const manual=new Map([[node.key,{node,lights,mode:i<6250?'全向停止':'南北放行'}]]);
  const rules=i<11500?manual:new Map();
  const targets=i<9000?[tile,world.at(tile.x+420,tile.y+800),world.at(tile.x+420,tile.y-900)]
   .flatMap(g=>flows(g,i)).filter(v=>v.route===route):[];
  const person={x:tile.x+roadCenter(tile,node.y-tile.y+42)-localLane/2,y:node.y+42,c:1,s:0,halfLength:7,halfWidth:7,kind:'pedestrian',level:'surface'};
  const solid=i>=5600&&i<8200?[person]:[];
  const rows=animate(q(targets,rules,i,world,tracked),i,
   {world,resumeGround:(_,v)=>onRoad(world.at(v.x,v.y),v.x,v.y),footprint:foot,isVisible:tracked,canAdvance:ordinaryApproachGuard(rules),solid});
  const matches=rows.filter(v=>v.route===route);
  assert.ok(matches.length<=1);
  if(!matches.length){if(last){exits++;assert.ok(last.y>=node.y+800,'known real road car was dropped early')}continue}
  const v=matches[0];last=v;max=Math.max(max,v.y-node.y);
  assert.ok(onRoad(world.at(v.x,v.y),v.x,v.y));
  if(solid.length){assert.equal(stationaryRoadOverlap(foot(v),person),false);if(v.brake)blockedFrames++}
 }
 t.diagnostic(JSON.stringify({exteriorTravel:max,exits,blockedFrames}));
 assert.ok(max>=800&&blockedFrames>0&&exits>0);
 const other=region(simulate(0));
 assert.deepEqual(q([],new Map(),16001,other,()=>true),[]);
});
