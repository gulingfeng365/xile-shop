import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStreetNetwork} from '../site/city2d-rebuild-streets.js';
import {measuredTile} from '../site/city2d-rebuild-world.js';
import {streetX,streetY,lane} from '../site/city2d-rebuild-block.js';
import {streetTop,streetInset,streetRow} from '../site/city2d-grid.js';
import {roadVehicleFootprint,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {createAmbientMotion} from '../site/city2d-ambient-motion.js';
const i=20,j=20,cx=streetX(i),cy=streetY(j);
const network=createStreetNetwork({at:()=>null,around:()=>[],external:()=>true});
const tiles=new Map(),ground={lookup:(u,v)=>({bounds:[u*840,streetTop(v),840,560+streetInset(v)],changed:true}),segment:network.segment};
const at=(x,y)=>{const u=Math.floor(x/840),v=streetRow(y),key=u+','+v;
 if(!tiles.has(key))tiles.set(key,measuredTile(ground,{around:()=>[]},u,v));return tiles.get(key);};
const world={at};
const footprint=v=>({...roadVehicleFootprint(v),level:'surface',route:v.route});
function car(axis,d,pos,shape='compact') {return {route:(axis?'v':'h')+'20/44/'+d,axis,d,x:cx+(axis?-d*lane/2:d*pos),y:cy+(axis?d*pos:d*lane/2),angle:axis?d*Math.PI/2:d>0?0:Math.PI,shape,spin:0}}

for(const shape of ['compact','sedan','van','v-coach'])for(const fps of [15,30,60]){
 test(`four-way measured unsignalised crossing clears all real hulls without shoving: ${shape} @${fps}`,()=>{
  const move=createAmbientMotion(),args={world,footprint,isVisible:()=>true,resumeGround:()=>true},initial=320;
  let previous=new Map(),braked=0,cleared=0;
  for(let n=0;n<=fps*8;n++){
    const pos=-initial+n*160/fps;
    const target=[car(0,1,pos,shape),car(0,-1,pos,shape),car(1,1,pos,shape),car(1,-1,pos,shape)];
    const out=move(target,n*1000/fps,args);
    assert.equal(out.length,4,'never delete a rendered vehicle for clearance');
    const inside=new Set();
    for(let x=0;x<out.length;x++){
     const v=out[x],p=previous.get(v.route),b=footprint(v);
     for(let y=x+1;y<out.length;y++)assert.equal(stationaryRoadOverlap(b,footprint(out[y])),false,'actual hull intersection');
     if(p){
      assert.ok((v.axis?v.y-p.y:v.x-p.x)*v.d>=-1e-7,'no backing shove');
      assert.ok(Math.hypot(v.x-p.x,v.y-p.y)<=245/fps+1e-7,'no jumps');
      assert.equal(v.axis?v.x:v.y,v.axis?p.x:p.y,'no lateral displacement');
     }
     const d=(v.axis?v.y-cy:v.x-cx)*v.d;
     if(d-b.halfLength<lane&&d+b.halfLength>-lane)inside.add(v.axis);
    }
    // Both directions of the same road may proceed together, but not
    // another axis while either occupied hull still spans the crossing.
    assert.ok(inside.size<=1,'perpendicular crossing occupancy');
    braked+=out.filter(q=>q.brake).length;
    cleared=out.filter(q=>q.d*(q.axis?q.y-cy:q.x-cx)>lane+footprint(q).halfLength).length;
    previous=new Map(out.map(q=>[q.route,q]))
  }
  assert.ok(braked>0,'at least one direction yielded');
  assert.equal(cleared,4,'no permanent gridlock');
 })
}
test('a blocked vehicle never gets forced through the actual car in its exit, while orthogonal traffic gets a turn',()=>{
 const move=createAmbientMotion(), parked=car(0,1,250,'v-coach'), solid=[footprint(parked)];
 const args={world,footprint,solid,isVisible:()=>true,resumeGround:()=>true};
 let crossCleared=false;
 for(let n=0;n<=120;n++){
  const pos=-320+n*8;
  const result=move([car(0,1,pos),car(1,1,pos)],n*50,args);
  assert.equal(result.length,2);
  const h=result.find(v=>!v.axis),v=result.find(v=>v.axis);
  assert.equal(stationaryRoadOverlap(footprint(h),solid[0]),false);
  assert.ok(h.x+footprint(h).halfLength<=parked.x-solid[0].halfLength);
  crossCleared||=v.y>cy+150
 }
 assert.ok(crossCleared)
})
test('cold visible junction does not publish both perpendicular bodies at the same time, but both opposing lanes can occupy',()=>{
 const run=createAmbientMotion(),args={world,footprint,isVisible:()=>true,resumeGround:()=>true};
 const proposals=[car(0,1,-20),car(0,-1,-20),car(1,1,-20),car(1,-1,-20)];
 const result=run(proposals,0,args);
 assert.equal(result.length,2);
 assert.equal(new Set(result.map(v=>v.axis)).size,1);
 assert.equal(stationaryRoadOverlap(footprint(result[0]),footprint(result[1])),false);
})
