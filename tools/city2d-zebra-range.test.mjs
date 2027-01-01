import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pedestrianRoadPlace,streetZebraOffset} from '../site/city2d-streets.js';
import {localLane} from '../site/city2d-grid.js';
import {createRoadClearance,roadVehicleFootprint} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
import {vehiclePersonOverlap,IMPACT_CRAWL_SPEED} from '../site/city2d-vehicle-impact.js';
const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const take=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const sample=new Function('x','y','u','v','placeAt',`
 const world63OwnerPlay=true,indoor=()=>false,roadWalkers=[],outerCrossings=[],p={id:'npc'};
 ${take('function crossingWalkers(','let lastFootFrame=')}
 ${take('if(world63OwnerPlay&&!indoor()&&Math.abs(u-x)','if(interactiveNpc(p))aimSubjects.push({x:u,y:v,height:p.child')}
 if(Math.abs(u-x)>=225&&roadWalkers.length)throw Error('local interaction radius changed');
 return crossingWalkers(roadWalkers.concat(outerCrossings),16,placeAt);
`);
const tile={x:0,y:0,dy:0},world={at:()=>tile};
const footprint=v=>({...roadVehicleFootprint(v),kind:'car',level:'surface',route:v.route});
for(const place of ['road','zebra'])for(const fps of [15,30,60,120])for(const offset of [200,225,300,400,450])for(const margin of [0,7.5,10])test(place+' margin '+margin+' '+'zebra approach at camera offset '+offset+' at '+fps+' fps',()=>{
 const lane=280+localLane/2;
 const half=roadVehicleFootprint({x:0,y:0,shape:'sedan'}).halfWidth;
 const person={x:place==='zebra'?420+streetZebraOffset:650,y:lane-(margin?half+margin:0)};
 const placeAt=(u,v)=>pedestrianRoadPlace(tile,u,v);
 assert.equal(placeAt(person.x,person.y),place);
 const resolve=createRoadClearance(),move=createAmbientMotion();
 let last,brake=false;
 for(let i=0;i<=fps*5;i++){
  const t=i/fps,car={x:person.x-155+85*t,y:lane,axis:0,d:1,angle:0,shape:'sedan',route:'h1/1/1'};
  const solid=t<3?sample(person.x-offset,person.y,person.x,person.y,placeAt):[];
  const [p]=move(resolve([car],solid,t*1000,footprint,null,world),t*1000,{world,solid,footprint});
  if(last&&Math.abs(p.x-(person.x-offset))<=410&&t<3&&Math.abs(p.x-last.x)*fps>IMPACT_CRAWL_SPEED)
   assert.equal(vehiclePersonOverlap(footprint(p),person,8),false,'impact in view at '+t);
  brake||=!!p.brake;
  last=p;
 }
 assert.equal(brake,margin!==10);
 assert.ok(last.x>person.x);
});

test('outer collection feeds only road and zebra walkers and expires each frame',()=>{
 assert.match(source,/crossingWalkers\(outerCrossings.length\?roadWalkers.concat\(outerCrossings\):roadWalkers,t-lastFootFrame/);
 assert.match(source,/roadWalkers=\[\];outerCrossings=\[\];/);
 assert.equal(sample(0,0,300,0,()=>'road')[0].roadPlace,'road');
 assert.equal(sample(0,0,300,0,()=>null).length,0);
 assert.equal(sample(0,0,571,0,()=>'zebra').length,0);
});
