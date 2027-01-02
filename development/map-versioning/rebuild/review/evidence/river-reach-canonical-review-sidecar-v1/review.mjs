// Pure sidecar contract review, exact source and current predecessor only.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {compileRiverReachPreview} from '../../../river-reach-compiler.mjs';
import {prepareRiverReachReviewSidecar,inspectRiverReachReviewSidecar,checkCurrentRiverGeometryFormat} from '../../../river-reach-review-sidecar.mjs';
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export function reviewSidecar(source,profile){
 const payload=prepareRiverReachReviewSidecar({...source,profiles:[profile]}),m=JSON.parse(source.manifestText);
 assert.equal(sha(source.manifestText),source.parentPin.manifestDigest);
 assert.equal(m.waterDigest,'335921f0351490b01f432ad2f046cddcc079b4c0998298341d24541334fa2fc2');
 assert.equal(payload.reference.digest,'2df922ef5870971c543a8b6c5b24d57e8ca36766661b18f32f764ed4d047a2f8');
 assert.equal(payload.reference.bytes,8356);
 assert.equal(payload.reference.requiredReaderFormat.minor,1);
 assert.equal(payload.object.districts.length,1);assert.equal(payload.object.unprofiledDistricts.length,295);
 assert.deepEqual(payload.object.districts[0].originalDistrict,{digest:'6e7cbde68b31945327e07b960a7ee8f83c7c364f18dd4b55af833a95b03799f7',bytes:1431961,adminDigest:'7cec92d9018c56eb5a0e37a7449bfa296da5f4930d8fae817a7495e3997a6c15'});
 assert.deepEqual(payload.object.districts[0].profileRecords[0].administrativeContacts,['YD-XL-XLC-YX']);
 assert.deepEqual(payload.object.districts[0].profileRecords[0].reserveBox,[8027719.763508296,8313322.653281779,6460.313740160316,23576.17492607236]);
 assert.equal(payload.object.actualWaterOwnerReceipt,null);assert.equal(payload.object.formalWriteAuthorized,false);assert.equal(payload.object.mayActivate,false);
 assert.deepEqual(inspectRiverReachReviewSidecar({...source,reference:payload.reference,payloadText:payload.payloadText}),payload);
 // The original geometry payload is captured once and re-read only from
 // its verified canonical snapshot, not a caller object's live boundary.
 const ownerRow=source.adminIndex.shards.find(r=>r.districtId===profile.scope.district),observed={...ownerRow};let nativeBoundarySnapshotReads=0;
 Object.defineProperty(observed,'payload',{enumerable:true,get(){nativeBoundarySnapshotReads++;return ownerRow.payload}});
 const observedIndex={...source.adminIndex,shards:source.adminIndex.shards.map(r=>r===ownerRow?observed:r)};
 assert.deepEqual(prepareRiverReachReviewSidecar({...source,adminIndex:observedIndex,profiles:[profile]}),payload);assert.equal(nativeBoundarySnapshotReads,1);
 const old=checkCurrentRiverGeometryFormat(source.parentPin,m);assert.equal(old.legacyExact,true);assert.equal(old.reachActive,false);
 const aliases=['waterGeometry','riverReaches','riverReachIndex','waterProfiles','riverWidthProfile'];
 for(const k of aliases)assert.throws(()=>checkCurrentRiverGeometryFormat(source.parentPin,{...m,[k]:payload.reference}));
 const futurePin={...source.parentPin,minor:1},futureManifest={...m,format:{...m.format,minor:1},waterGeometry:payload.reference};
 assert.throws(()=>checkCurrentRiverGeometryFormat(futurePin,futureManifest));
 assert.throws(()=>checkCurrentRiverGeometryFormat(futurePin,{...m,format:{...m.format,minor:1}}));
 assert.throws(()=>checkCurrentRiverGeometryFormat({...source.parentPin,world:'fake'},{...m,format:{...m.format,world:'fake'}}));
 const badRef={...payload.reference,path:'water/reaches-v1.json'};
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:badRef,payloadText:payload.payloadText}));
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:payload.reference,payloadText:payload.payloadText+'\n'}));
 const altered=structuredClone(payload.object);altered.districts[0].profileRecords[0].reserveBox[0]+=1;
 const alteredText=JSON.stringify(altered)+'\n',alteredRef={...payload.reference,digest:sha(alteredText),bytes:Buffer.byteLength(alteredText,'utf8')};
 // Even a self-consistent new hash cannot make derived coverage authoritative.
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:alteredRef,payloadText:alteredText}));
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,manifestText:source.manifestText+' ',profiles:[profile]}));
 const badHydro=JSON.parse(source.hydrologyText);badHydro.rivers[0].path[0][0]+=1;
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,hydrologyText:JSON.stringify(badHydro),profiles:[profile]}));
 // Payload mutation while retaining all alleged original admin receipts.
 const admin=structuredClone(source.adminIndex);admin.shards[0].payload.tileIds.push('fake-tile');
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,adminIndex:admin,profiles:[profile]}));
 const raw=new Map(source.districtTextById);raw.set(profile.scope.district,raw.get(profile.scope.district)+'\n');
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,districtTextById:raw,profiles:[profile]}));
 // A shape-valid original R1/4 profile far outside the named district cannot
 // create a reader scope. This is an artificial negative, not actual survey.
 const wrong=structuredClone(profile),[a,b]=wrong.source.channel,L=Math.hypot(b[0]-a[0],b[1]-a[1]),t=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-t[1],t[0]];
 wrong.sections=[50000,50500,51000].map(s=>{const m=a.map((x,i)=>x+s*24*t[i]);return {chainageM:s,leftBank:m.map((v,i)=>v+30*12*n[i]),rightBank:m.map((v,i)=>v-30*12*n[i]),widthM:30}});
 const outsideSource={scope:wrong.scope,hydrologyGitBlob:wrong.source.hydrologyGitBlob,hydrology:JSON.parse(source.hydrologyText)};
 assert.equal(compileRiverReachPreview(wrong,outsideSource).actualOwnerVerified,false);
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,profiles:[wrong]}));
 const realOwnerBoundary=source.adminIndex.shards.find(r=>r.districtId===profile.scope.district).payload.boundary;
 const spoof=geometry=>({contains:()=>true,intersects:()=>JSON.stringify(geometry)===JSON.stringify(realOwnerBoundary)});
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,profiles:[wrong],surface:spoof}));
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,profiles:[profile],surface:spoof}));
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:payload.reference,payloadText:payload.payloadText,surface:spoof}));
 const forged=structuredClone(payload.object);
 forged.districts[0].profileRecords[0].profile=wrong;
 const forgedText=JSON.stringify(forged)+'\n',forgedRef={...payload.reference,digest:sha(forgedText),bytes:Buffer.byteLength(forgedText,'utf8')};
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:forgedRef,payloadText:forgedText}));
 assert.throws(()=>inspectRiverReachReviewSidecar({...source,reference:forgedRef,payloadText:forgedText,surface:spoof}));
 assert.throws(()=>prepareRiverReachReviewSidecar({...source,profiles:[profile,profile]}));
 return {format:'river-reach-cover-sidecar-proof-v1',predecessor:{manifestSha:sha(source.manifestText),districtSha:sha(source.districtTextById.get(profile.scope.district)),sourceWaterDigest:m.waterDigest,originalAdminIndexDigest:source.adminIndex.manifestDigest,originalAdminSeams:source.adminIndex.seams.length,originalAdminPayloads:source.adminIndex.shards.length},reference:payload.reference,sidecar:payload.object,roundTripExact:true,legacyFormat:old,negativeTests:aliases.length+17,nativeBoundarySnapshotReads,actualAuthority:null,mayActivate:false};
}
