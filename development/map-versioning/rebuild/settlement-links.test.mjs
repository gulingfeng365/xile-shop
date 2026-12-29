import test from 'node:test';
import assert from 'node:assert/strict';
import {metre,streetRow} from '../../../site/city2d-grid.js';
import {streetX,streetY,walkLine,verge,lane} from '../../../site/city2d-rebuild-block.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {measuredTile} from '../../../site/city2d-rebuild-world.js';
import {inside} from '../../../site/city2d-geometry.js';
import {settlementStreets} from '../../../site/city2d-rebuild-links.js';
import {drawRebuildExterior} from '../../../site/city2d-rebuild-exterior.js';

const i=620,j=760;
const empty={around:()=>[],at:()=>null,metro:{gates:new Map()}};

for(const axis of [0,1])test('one bridge carries both sidewalks and lanes with solid rails and banks, axis '+axis,()=>{
  const x=streetX(i),y=streetY(j),span=axis?streetY(j+1)-y:840;
  const point=(a,b)=>[x+(axis?b:a),y+(axis?a:b)];
  const edge=[i,j,axis],bridge={edge,water:'桥面实测河',channel:[point(span/2,-1200),point(span/2,1200)]};
  const footways={roads:[edge],bridges:[bridge]};
  const view={...empty,footways};
  const ground=streetGround(view),segment=ground.segment(...edge);
  assert.equal(streetGround(empty).segment(...edge),null);
  assert.equal(segment.connector,true);
  assert.deepEqual(segment.bridge,bridge);
  for(const carriageway of segment.lanes){
    assert.equal(carriageway.width,3*metre);
    assert.equal(ground.clear(...carriageway.points,metre),true);
  }
  for(const side of [-1,1]){
    const a=point(walkLine,side*walkLine),b=point(span-walkLine,side*walkLine);
    assert.equal(ground.clear(a,b),true);
    assert.equal(ground.walk(a,b)?.distanceM,(span-2*walkLine)/metre);
    const rail=point(span/2,side*(verge-3));
    const wet=point(span/2,side*(verge+30));
    for(const hazard of [rail,wet]){
      assert.equal(ground.clear(hazard),false);
      const [u,v]=hazard;
      const tile=measuredTile(ground,view,Math.floor(u/840),streetRow(v));
      assert.ok(tile.boxes.some(box=>box[4]==='bridge-bank'&&inside(u-tile.x,v-tile.y,box,8)));
    }
    assert.equal(ground.clear(point(0,side*(verge+30)),point(span,side*(verge+30))),false);
  }
  assert.equal(ground.segment(i+1-axis,j+axis,axis),null);
  for(const flat of [true,false]){
    const colors=[],words=[];
    const c={save(){},restore(){},beginPath(){},rect(){},clip(){},translate(){},
      transform(){},fillRect(){colors.push(c.fillStyle)},roundRect(){},fill(){},moveTo(){},lineTo(){},
      closePath(){},ellipse(){},fillText(t){words.push(t)}};
    drawRebuildExterior(c,{blocks:[],segments:[segment],bounds:[x-420,y-440,1680,1440],flat});
    assert.ok(colors.includes('#589ba9')&&colors.includes('#466163'));
    assert.ok(words.includes(bridge.water+'桥'));
    assert.equal(segment.lanes.length,2);
    assert.equal(segment.lanes[0].width,lane);
  }
});

test('an orphan, doubled or malformed bridge cannot acquire a roadway',()=>{
  const edge=[i,j,0],channel=[[0,1],[960,300]],bridge={edge,water:'河',channel};
  assert.throws(()=>settlementStreets({bridges:[bridge]}),/invalid local bridge/);
  assert.throws(()=>settlementStreets({roads:[edge,edge]}),/duplicate/);
  assert.throws(()=>settlementStreets({roads:[edge],bridges:[bridge,bridge]}),/invalid/);
  assert.throws(()=>settlementStreets({roads:[edge],bridges:[{...bridge,channel:[[0,1],[0,1]]}]}),/invalid/);
});
