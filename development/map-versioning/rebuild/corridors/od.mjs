// Small public origin / destination table. Every row is one physical line;
// transfers are references to a journey shared by several line rows.
import assert from 'node:assert/strict';
import {hash,put} from '../artifact.mjs';
import {corridorSource,reviewedScreen,screenHash} from './evidence.mjs';

export function originDestinations(area,row){
  const raw=area.lines.get(row.line),[a,b]=raw.stations;
  const users=area.users.get(row.line);
  assert(raw.stations.length===2&&row.district===area.shard.district);
  const gates=new Map();
  const stops=raw.stations.map(s=>{
    const exits=[s,...s.exits??[]].map(g=>{
      assert(!gates.has(g.id));gates.set(g.id,s.id);
      return {id:g.id,point:g.point,shaft:g.shaft};
    });
    return {id:s.id,point:s.point,shaft:s.shaft,exits:exits.slice(1),
      links:(s.transfers??[]).map(t=>[t.lineId,t.stationId])};
  });
  const source=new Map((area.regional.get(row.line)??[]).filter(r=>r.kind==='rural').map(r=>[r.settlement,r]));
  const pairs=new Map();
  for(const u of users){
    const h=area.view.locate(u.id),r=source.get(h.settlementId);
    const [line,entry,exit,shop]=u.slot>=0?area.shard.shopping.routes[u.slot]:
      [r.line,r.entryId??a.id,r.exitId??b.id,r.targetDoor];
    assert(line===row.line&&gates.has(entry)&&gates.has(exit)&&gates.get(entry)!==gates.get(exit));
    assert(shop===u.shop);
    const key=JSON.stringify([entry,exit,shop,h.settlementId]);
    const item=pairs.get(key)??{entry,exit,shop,from:h.settlementId,to:area.view.locate(shop).settlementId,
      homes:0,units:0,maxEntryM:0,maxExitM:0};
    item.homes++;item.units+=h.spec.units;
    item.maxEntryM=Math.max(u.entry,item.maxEntryM);item.maxExitM=Math.max(u.exit,item.maxExitM);
    pairs.set(key,item);
  }
  const direct=[...pairs.values()];
  assert.equal(direct.reduce((n,c)=>n+c.units,0),row.directUnits);
  assert.equal(direct.reduce((n,c)=>n+c.homes,0),row.directHomes);
  const transfer=area.proof.flatMap(p=>p.transfers.filter(t=>t[2].includes(row.line)));
  const transferUnits=transfer.reduce((n,t)=>n+area.view.locate(t[0]).spec.units,0);
  const {line,district,city,kind,priority,protect,source:origin,destination,people,households,tripScenarios,
    employedScale,sourceJobs,destinationJobs,commute,fleet,headwayMs,rideMs,trainKmPerMotionHour}=row;
  return {line,district,city,kind,priority,protect,source:origin,destination,stops,pairs:direct,
    transferHomes:transfer.length,transferUnits,people,households,tripScenarios,employedScale,sourceJobs,
    destinationJobs,context:commute.map(({workstations,workBuildings,customerPlaces,largestWorkplace,centreM})=>
      ({workstations,workBuildings,customerPlaces,largestWorkplace,centreM})),
    fleet,headwayMs,rideMs,trainKmPerMotionHour};
}
export function od(source,screen){
  const rows=[];
  for(const [district,lines] of Map.groupBy(screen.rows,q=>q.district)){
    const area=source.district(district);
    for(const row of lines)rows.push(originDestinations(area,row));
  }
  assert.equal(rows.length,4492);
  return {mode:'public-direct-door-pairs',pin:source.pin,screenHash,rows};
}
if(import.meta.main){
  const [doors,housing,screen,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/od.mjs DOORS TWO_STOPS SCREEN OUT');
  const data=od(corridorSource(doors,housing),reviewedScreen(screen));
  put(out,data);console.log({digest:hash(data),lines:data.rows.length});
}
