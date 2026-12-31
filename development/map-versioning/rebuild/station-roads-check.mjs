// CITY_NATIONAL=1 node station-roads-check.mjs proposals.json proofs [parent pin [installed pin]]
// A proposal subset uses the same {revision,districts,summary.maxRoads}
// shape. It is always checked against the pre-retirement door proof. When
// given a new candidate require every adopted edge there, without inserting
// the proposed geometry into the candidate being tested.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../site/city2d-rebuild-services.js';
import {hydrography,verifyWalkLimit,surveyTiles} from './settlement-audit.mjs';
import {certifySettlementLinks} from './settlement-plan.mjs';
import {surveyInput} from './station-roads-survey.mjs';
import {sweptTurns} from './station-roads-land.mjs';
import {shortBranches} from './station-roads-groups.mjs';
import {auditStationRoads,measureRoadWalk,stationRoadUnion,withStationRoads} from './station-roads.mjs';

const read=path=>JSON.parse(readFileSync(path));
export function checkStationRoads(report,proofs,source,installed){
  const {artifact,original,constraints,boundaries}=source,water=hydrography();
  assert.equal(report.revision,artifact.pin.revision,'different source map');
  const retained=surveyTiles(installed?.original??original);
  const maxRoads=report.summary.maxRoads;
  const stats={source:report.revision,installed:installed?.artifact.pin.revision??null,
    districts:0,lines:0,homes:0,roads:0,turns:0,streetLegs:0,nativeLegs:0,maxM:0};
  const seen=new Set();
  for(const [id,rows] of Object.entries(report.districts)){
    if(!rows.length)continue;
    const shard=artifact.district(id),boundary=boundaries.get(id);
    const branches=shortBranches(shard,read(join(proofs,id+'.json')));
    for(const plan of rows){
      const q=branches.find(b=>b.line.id===plan.line);
      assert.ok(q&&!q.blocked&&!seen.has(plan.line),'unknown, repeated or protected service '+plan.line);
      seen.add(plan.line);
      assert.deepEqual(plan.homes,q.homes.map(h=>h.id),'incomplete service group');
      assert.ok(auditStationRoads({...q,shard,boundary,original,constraints,maxRoads},plan),'invalid plan '+plan.line);
    }
    const addition=stationRoadUnion(rows),target=installed?.artifact.district(id)??withStationRoads(shard,addition);
    if(installed)assert.deepEqual(target.footways,withStationRoads(target,addition).footways,'missing installed roads');
    certifySettlementLinks(target,{boundary},constraints);
    const view=openDistrict(target),built=streetGround(view),native=streetGround(view,retained);
    for(const edge of addition.roads){
      const turns=sweptTurns(built,edge);
      assert.ok(turns,'unsafe turn '+edge);
      stats.roads++;stats.turns+=turns;
    }
    for(const plan of rows){
      const homes=plan.homes.map(id=>view.locate(id)),shop=view.locate(plan.shop);
      assert.ok(isRetailStore(shop?.spec)&&homes.every(h=>h?.spec.kind==='housing'),'incorrect destination');
      for(const [ground,key] of [[built,'streetLegs'],[native,'nativeLegs']]){
        const {recovered}=verifyWalkLimit(ground,homes,[shop],{radius:800,water,exact:true});
        assert.equal(recovered.length,homes.length,'combined walk over 800 m '+plan.line);
        for(const h of homes)for(const [a,b] of [[h,shop],[shop,h]]){
          const distance=measureRoadWalk(ground,native,a.point,b.point,water);
          assert.ok(Number.isFinite(distance)&&distance>0,'unverified combined walk '+a.id+' to '+b.id);
          stats.maxM=Math.max(stats.maxM,distance);
          stats[key]++;
        }
      }
      stats.homes+=homes.length;
      stats.lines++;
    }
    stats.districts++;
  }
  assert.ok(stats.lines&&stats.streetLegs===2*stats.homes&&stats.nativeLegs===2*stats.homes);
  return stats;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),[file,proofs,parent,pin,target,targetPin]=args;
  if(![2,4,6].includes(args.length))throw Error('expected proposals, proofs and optional map directory/pin pairs');
  const installed=target?surveyInput({parent:target,pin:targetPin}):null;
  console.log(JSON.stringify(checkStationRoads(read(file),proofs,surveyInput({parent,pin}),installed)));
}
