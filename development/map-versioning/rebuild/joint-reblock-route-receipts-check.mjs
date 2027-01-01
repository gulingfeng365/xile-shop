// Static exact artifact contract regression; no game, owner, write, or signature.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {hash} from './artifact.mjs';
import {reviewNationalReblockRoutes,reviewReblockRouteDistrict,verifyRouteJointProof,verifyExactRouteInventory,routeJointProof,routeJointProofV3} from './joint-reblock-route-receipts.mjs';

export function verifyExactRouteInventoryNegative(v2Raw,v3Raw){
 for(const [raw,pin] of [[v2Raw,routeJointProof],[v3Raw,routeJointProofV3]]){
  const inv=verifyExactRouteInventory(raw,pin);assert.equal(inv.rows.length,296);
  const altered=structuredClone(inv);altered.rows[0].reviewDigest='0'.repeat(64);
  assert.throws(()=>verifyExactRouteInventory(Buffer.from(JSON.stringify(altered)),pin),/exact unsigned route inventory bytes mismatch/);
  assert.throws(()=>verifyExactRouteInventory(Buffer.concat([raw,Buffer.from(' ')]),pin),/exact unsigned route inventory bytes mismatch/);
 }
 return {tamperNegatives:4,sourceOnly:true};
}
export function verifyExactJointRouteSample({parentRoot,draftRoot,jointReportBytes,institutionReportBytes}){
 const ids=['YD-BC-01-D01','YD-BC-01-D02','YD-BC-02-D05'];
 const joint=verifyRouteJointProof(jointReportBytes);
 assert.equal(joint.formalWriteAuthorized,false);
 const bad=Buffer.from(jointReportBytes);bad[0]^=1;
 assert.throws(()=>verifyRouteJointProof(bad),/unverified joint geometry report/);
 const result=reviewNationalReblockRoutes({parentRoot,draftRoot,jointReportBytes,institutionReportBytes,districtIds:ids});
 assert.equal(result.verifiedJointSource,routeJointProof.rawSha256);
 assert.equal(result.allParentDistrictReferencesScanned,296);
 assert.equal(result.changedDistricts,3);
 assert.equal(result.sourceOnly,true);assert.equal(result.signedMap,false);
 assert.equal(result.authorizesWrite,false);assert.equal(result.mayActivate,false);
 assert.equal(result.completeNationwideRouteProof,false);
 assert.deepEqual(result.counts,{changedIds:391,crossReferences:0,sourceContacts:1,busBounds:0,routeReceipts:520,narrowVerified:432,unverified:88});
 assert.equal(result.districts.every(x=>x.railGallery?.ok),true);
 assert.equal(result.districts.reduce((n,x)=>n+x.counts.changedParking,0),316);
 const rows=result.districts.flatMap(x=>x.routeReceipts),through=rows.filter(x=>x.line==='xlr-through-db6b7c5aabc5b35df4ec'&&x.type==='regional-metro');
 assert.equal(through.length,2);
 assert.ok(through.every(x=>x.ok&&x.returnService&&x.entry.ok&&x.exit.ok&&x.entry.entry!==x.exit.entry));
 assert.deepEqual(through.map(x=>x.entry.forward.distanceM).sort((a,b)=>a-b),[14.708333333333334,49.375]);
 const id=ids[0],parentManifestBytes=readFileSync(join(parentRoot,'manifest.json')),previousBytes=readFileSync(join(parentRoot,'districts',id+'.json')),candidateBytes=readFileSync(join(draftRoot,'changed-districts',id+'.json'));
 const impact=JSON.parse(readFileSync(join(draftRoot,'reviews',id+'.json'))).review,changed=structuredClone(impact);
 changed.routeImpact.beforeRefs=[];
 assert.throws(()=>reviewReblockRouteDistrict({parentManifestBytes,previousBytes,candidateBytes,impact:changed}),/actual measured reblock impact differs/);
 const tampered=Buffer.from(candidateBytes);tampered[20]^=1;
 assert.throws(()=>reviewReblockRouteDistrict({parentManifestBytes,previousBytes,candidateBytes:tampered,impact}),Error);
 const digest=hash(result);
 assert.equal(digest,'858761f53df8693b2545e6df42bd2dfdfbf4dba513964e4b8cf3187a1c5728e5');
 return {sourceOnly:true,authorizesWrite:false,checks:5,counts:result.counts,digest};
}
if(import.meta.main){
 const [parentRoot,draftRoot,joint,institution]=process.argv.slice(2);
 assert.ok(parentRoot&&draftRoot&&joint&&institution,'expected actual parent, joint draft, joint report and original institution report');
 console.log(JSON.stringify(verifyExactJointRouteSample({parentRoot,draftRoot,jointReportBytes:readFileSync(joint),institutionReportBytes:readFileSync(institution)})));
}
