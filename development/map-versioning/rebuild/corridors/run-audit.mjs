// Verify an operating amendment at each old door. Never substitute a
// different market, terminal, business programme, slot or passenger plan.
import assert from 'node:assert/strict';
import {hash} from '../artifact.mjs';
import {routingContext} from '../station-metrics.mjs';
import {precision} from '../station-scan.mjs';
import {direct,isolated} from './trial.mjs';

export function verifyBatches(area,trial,accepted,world,water,fares,ledger){
  if(!accepted.length)return [];
  const old=routingContext(area.shard,world,water,{pin:area.pin});
  const fresh=routingContext(trial,world,water,{pin:isolated(area.pin,trial)});
  const results=[];
  for(const q of accepted){
    const actual=[],line=area.lines.get(q.line);
    const [x,y]=line.stations.map(s=>s.id);
    const row={line:q.line,units:0,homes:0,hostTrips:0,maxWalkM:0,waitMs:q.waitMs,baseFare:0};
    function verify(a,b){
      const samples=[];
      for(const [from,to,p,r] of [[a,b,x,y],[b,a,y,x]]){
        const was=direct(old,line.id,from,to,p,r),now=direct(fresh,line.id,from,to,p,r);
        assert.deepEqual(was.walk,now.walk);
        assert.equal(was.rideM,now.rideM);
        assert.equal(now.ms-was.ms,(q.headwayMs-q.oldHeadwayMs)/2);
        const price=fares.metro([was.rideM]);
        assert.equal(price,fares.metro([now.rideM]));
        row.baseFare=Math.max(row.baseFare,price);
        row.maxWalkM=Math.max(row.maxWalkM,...now.walk);
        row.hostTrips+=2;
        samples.push([was.actualMs,now.actualMs,now.ms-was.ms,price]);
      }
      actual.push([a.id,b.id,samples]);
    }
    verify(...line.stations);
    for(const {id,shop} of area.users.get(q.line)){
      assert(!ledger.has(id),'duplicate customer service '+id);ledger.add(id);
      const a=old.view.locate(id),b=old.view.locate(shop);
      assert.deepEqual(a,fresh.view.locate(id));assert.deepEqual(b,fresh.view.locate(shop));
      row.units+=a.spec.units;row.homes++;
      verify(a,b);
    }
    const reference=area.rows.get(q.line);
    assert.deepEqual([row.units,row.homes],[reference.units,reference.homes]);
    results.push({...row,maxWalkM:precision(row.maxWalkM),receipts:hash(actual)});
  }
  return results;
}
