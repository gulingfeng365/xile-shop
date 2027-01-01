// Exact source-only underground civil reservation regression.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from './artifact.mjs';
import {compilePassage} from '../../../site/city2d-rebuild-passage.js';
import {routeMetres} from '../../../site/city2d-map-contract.js';
import {reviewExactUndergroundSourceReservations,localizeActualRailCoverBlockers} from './underground-civil-source-review.mjs';
export function verifyActualUndergroundSourceReview({parentRoot,priorDraftRoot,supplementRoot}){
 const old=reviewExactUndergroundSourceReservations({parentRoot,priorDraftRoot}),extra=reviewExactUndergroundSourceReservations({parentRoot,priorDraftRoot,supplementRoot}),trace=localizeActualRailCoverBlockers({parentRoot,priorDraftRoot,supplementRoot});
 assert.deepEqual(old.counts,{yards:5350,yardGeometryClear:5350,yardGateStaticClear:5342,yardGeometryNewlyBlocked:0,yardAccessNewlyBlocked:0,yardProtectedOwnerRequired:8,lines:68,lineCoverClear:60,lineCoverNewlyBlocked:1,lineNewlyGateBlocked:5,passages:23,passageStaticTwoWayClear:23,passageNewlyBlocked:0});
 assert.equal(hash(old),'8b159b619f299d4f2b2a95df9662d9c6183a224e62fef9e8f65865bb01c63f82');
 assert.deepEqual(extra.counts,{yards:382,yardGeometryClear:382,yardGateStaticClear:376,yardGeometryNewlyBlocked:0,yardAccessNewlyBlocked:0,yardProtectedOwnerRequired:6,lines:34,lineCoverClear:29,lineCoverNewlyBlocked:1,lineNewlyGateBlocked:11,passages:0,passageStaticTwoWayClear:0,passageNewlyBlocked:0});
 assert.equal(hash(extra),'5fb5825a32a99c9585274588525278c51bcc77730ca413fba10e6ba32ee4ad8d');
 assert.equal(trace.digest,'eed1b0453cba24d85c2967e9fb90ea36f086217380dce27ce86ffbd5aed861c8');
 assert.deepEqual(trace.rows.map(r=>[r.district,r.depthM,r.oldCover,r.newCover,r.offenders[0].id]),[['YD-XL-03-D02',18,10.2,19.799999999999997,'xlb-yd-xl-03-town-0010-1v'],['YD-FY-01-D01',18,12.6,22.799999999999997,'xlb-yd-fy-01-main-0001-7g']]);
 const d=JSON.parse(readFileSync(join(parentRoot,'districts','YD-BC-02-D04.json'))),p=d.passages.find(x=>x.id==='xlp-xlb-yd-bc-02-town-0012-4n-road-727450164');
 assert.deepEqual(compilePassage(p),p);
 assert.throws(()=>compilePassage({...p,distanceM:routeMetres(p.path)}),/changed pedestrian passage/);
 assert.ok([old,extra,trace].every(x=>x.sourceOnly&&!x.signedMap&&!x.mayActivate&&x.actualOperatingService===null));
 return {sourceOnly:true,oldDigest:hash(old),supplementDigest:hash(extra),coverBlockerRowsDigest:trace.digest,passageVerticalNegative:true};
}
if(import.meta.main){
 const [parentRoot,priorDraftRoot,supplementRoot]=process.argv.slice(2);
 assert.ok(parentRoot&&priorDraftRoot&&supplementRoot,'exact original actual source directories required');
 console.log(JSON.stringify(verifyActualUndergroundSourceReview({parentRoot,priorDraftRoot,supplementRoot})));
}
