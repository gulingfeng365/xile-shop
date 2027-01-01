import test from 'node:test';
import assert from 'node:assert/strict';
import {ruralBerth} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {junction} from '../rural-roads.mjs';
import {trace} from './trace.mjs';
import {vehicleEnvelope,trajectory,accessBand,recoverTrip} from './airport.mjs';

test('the full walking chain includes street to door and both clearance bands',()=>{
  const s={anchor:[0,0],approach:[240,0],street:[240,24],door:[240,60]};
  assert.equal(accessBand(s,[125,8,1,2]),'blocked');
  assert.equal(accessBand(s,[234,12,1,2]),'blocked');
  assert.equal(accessBand(s,[240,50,1,2]),'blocked');
  assert.equal(accessBand(s,[24009,0,2,1]),'review');
  assert.equal(accessBand(s,[24010,0,2,1]),'catchment');
  assert.equal(accessBand(s,[48009,0,2,1]),'catchment');
  assert.equal(accessBand(s,[48010,0,2,1]),'clear');
});

test('collision between samples rejects a travel segment even if both ends clear the shaft',()=>{
  const rows=[[0,0,0,0,0],[9000,1800,0,0,1800]];
  for(const fleet of ['v-port','v-taxibus']){
    assert.equal(vehicleEnvelope(fleet,rows,[900,1,58,58]).clear,false);
    assert.throws(()=>trajectory(fleet,rows,[{id:'test',rect:[900,1,58,58]}]),/through vehicle/);
    assert.deepEqual(trajectory(fleet,rows,[{id:'test',rect:[900,180,58,58]}]),[]);
  }
});

test('parking approach replays the authored road arcs and refuses a changed curb or retimed trace',()=>{
  const i=105,j=405,[x,y]=junction([i,j]),y2=junction([i,j+1])[1];
  const turns=[[[[i+1,j],1],[[i+1,j+1],2]],[[[i,j+1],3],[[i,j],0]]];
  for(const fleet of ['v-port','v-taxibus']){
    const pad=ruralBerth(fleet,0,[x+420,y+96]);
    const station={...ruralBerth(fleet,2,[x+420,y2-96]),siteId:'sign'};
    const g={fleet,stations:[station]},steps=[],expect=[];
    for(const [n,[a,b]] of [[pad,station],[station,pad]].entries()){
      const leg=trace(a,b,turns[n]);
      expect.push(leg.rows);steps.push({turns:turns[n],m:Math.round(leg.length/24*1000)/1000,ms:leg.travel});
    }
    const trip={siteId:station.siteId,street:station.street,axisPoint:pad.axisPoint,dir:pad.dir,steps};
    assert.deepEqual(recoverTrip(trip,g),expect);
    const corner=expect[0].find(r=>r[3]>.4&&r[3]<.7);
    assert.throws(()=>trajectory(fleet,expect[0],[{id:'corner',rect:[corner[1],corner[2],5,5]}]));
    assert.throws(()=>recoverTrip({...trip,street:[0,0]},g));
    steps[0].ms++;
    assert.throws(()=>recoverTrip(trip,g));
  }
});
