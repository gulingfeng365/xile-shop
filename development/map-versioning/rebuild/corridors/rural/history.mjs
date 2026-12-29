// The exterior path to each old lift is unchanged on this immutable map.
// Compare both directions between the same public thresholds, including
// every previously required stair/lift, gate and platform segment. Add a
// replacement only at the old threshold, never at an assumed station centre.
import assert from 'node:assert/strict';
import {hydrography,retainedWorld} from '../../settlement-audit.mjs';
import {routingContext} from '../../station-metrics.mjs';
import {servicePath} from '../journey.mjs';
import {put} from '../../artifact.mjs';
import {tariff} from '../fare.mjs';
import {ruralSource,odDigest} from '../rural-roads.mjs';

export async function serviceHistory(src,progress=()=>{}){
  const {a,rows}=src,world=retainedWorld(a),water=hydrography(),fares=await tariff(),out=[];
  for(const [district,list] of Map.groupBy(rows,q=>q.district)){
    const ctx=routingContext(a.district(district),world,water,{pin:a.pin});
    for(const row of list){
      const [home,shop]=ctx.lines.get(row.line).stations;
      assert.deepEqual([home.id,shop.id],row.stops.map(s=>s.id));
      assert.deepEqual([home.point,shop.point],row.stops.map(s=>s.point));
      const visit=servicePath(ctx,{mode:'metro',lines:[row.line],entry:home.id,exit:shop.id},fares);
      const old=[visit(home,shop),visit(shop,home,true)];
      assert(old.every(t=>t&&t.expectedMs>row.headwayMs/2&&t.fare>0));
      out.push({line:row.line,headwayMs:row.headwayMs,old});
    }
    progress(out,district);
  }
  return {mode:'old-gate-round-trips',pin:a.pin,odDigest,fareHash:fares.digest,rows:out};
}
if(import.meta.main){
  const [od,out]=process.argv.slice(2);
  assert(out);
  let n=0;
  const result=await serviceHistory(ruralSource(od),(rows,id)=>{
    if(rows.length>=n){console.error(new Date().toISOString(),id,rows.length);n=rows.length+500}
  });
  console.log(put(out,result),result.rows.length);
}
