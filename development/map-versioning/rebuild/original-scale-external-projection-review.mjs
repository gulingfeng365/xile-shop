import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const sha=b=>createHash('sha256').update(b).digest('hex');
export const originalSourceHead='3f8337f05e92cbd448813c92dc3ef54f8463a970';
export const originalNativePins=Object.freeze({"site/city2d-rebuild-block.js":"8dff50fb2c198b468118f01e7bc55abb241b9e2f51af06f3f70037d5a0559c98","site/city2d-grid.js":"0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb","site/city2d-nation-data.js":"f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604"});
export const proofPins=Object.freeze({"composition":{"rawSHA":"d140d3975d4291840c9dd73b256f2774e3eddceb102c3ae8d7090c4170b02af3","bytes":1351714},"civic":{"rawSHA":"ed01e037fb580637a8b6888887e118882cacf427c20898911f2f8922ddeaa7fc","bytes":354162},"school1532":{"rawSHA":"d85bb5ed268b59cb4f56576e8fa19c7f9eecf7b9ca67b47c637759d9e794b270","bytes":307058},"airport2":{"rawSHA":"3cce75f0b04cba988a6b8def014ba735dca4c64ce47998bb030ea68dd05f3f8d","bytes":33039},"industry-designated":{"rawSHA":"455159fdfc98a1f57be7e36992f0f909dbe83515245bee1c838fb8202277aa68","bytes":1168},"industry":{"rawSHA":"e361e32a9b428943f91d81a912b9aa270dfb5b564fe16e6d13eeb8381ce69c12","bytes":180258},"stationInstitution":{"rawSHA":"187ec26b23f41ba575fa8de61d923efa421507826380c35b706e478a87f851dd","bytes":252606},"station5":{"rawSHA":"93313ec7d73ed1b0674f41f39663f13a1bb21bf9751b6084315d3d8c2af9e89b","bytes":70518},"station8":{"rawSHA":"127be8b804d8c6b0b4ddcc45a03410b231cc6349656addac72eb6dea05a77e09","bytes":101650},"station2":{"rawSHA":"299de9a3b57cc10aabbd837fa0e28b2112080e53fe73c38d88dd91015670e96b","bytes":27484},"stationLast":{"rawSHA":"5dbec5b58b335ca81311bd843181297be163e1890b563fc4b69a23dd16f1e23c","bytes":6051},"fire":{"rawSHA":"318318b96b77b1ce661f9d0a415982435fa701848eb8be25c7d94eb8b62702d8","bytes":59993},"schoolWhole":{"rawSHA":"46f5b4c50fac5d345495e2f1ed42733ecc1b09404bd04d74ee9cf6c4adba81df","bytes":6200512},"joint":{"rawSHA":"f864636a293d58dca3aece3b93f9d335cf586c8468f0b481d3f939af0a3473a4","bytes":12541571}});
for(const p of Object.values(proofPins))Object.freeze(p);
const decode=s=>JSON.parse(gunzipSync(Buffer.from(s.trim(),'base64')));
const checked=(key,raw)=>{assert.ok(Buffer.isBuffer(raw));const p=proofPins[key];assert.ok(p,'unsupported input');assert.equal(raw.length,p.bytes,key+' raw size');assert.equal(sha(raw),p.rawSHA,key+' exact raw SHA');return JSON.parse(raw);};
const verifyRoot=sourceRoot=>{const root=fs.realpathSync(sourceRoot);const git=(...a)=>execFileSync('git',a,{cwd:root}).toString().trim();assert.equal(fs.realpathSync(git('rev-parse','--show-toplevel')),root);assert.equal(git('rev-parse','HEAD'),originalSourceHead);assert.equal(git('status','--porcelain=v1','--untracked-files=no','--','site','development/map-versioning','design/world'),'');for(const [n,p] of Object.entries(originalNativePins)){const f=root+'/'+n;assert.equal(fs.realpathSync(f),f);assert.equal(sha(fs.readFileSync(f)),p);}return root;};
const pin='xl-map-02-05f56dbbb7a3b6f9ac5af2f9', manifest='306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27';
const authority={actualLegalLandRights:null,actualMapSigning:null,actualPublisherCAS:null,actualRoadAccess:null,actualOperationalCapacity:null,formalWriteAuthorized:false,mayActivate:false};
const validRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
export const strictOverlapM2=(a,b)=>{assert.ok(validRect(a)&&validRect(b));const x=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),y=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);return x>1e-8&&y>1e-8?x*y/576:0;};
export async function reviewExternalProjection(sourceRoot,rawByKey){
 const root=verifyRoot(sourceRoot);assert.equal(process.env.CITY_NATIONAL,'1');
 const [block,grid]=await Promise.all(['site/city2d-rebuild-block.js','site/city2d-grid.js'].map(n=>import(pathToFileURL(root+'/'+n).href)));assert.equal(grid.national,true);assert.equal(grid.metre,24);assert.equal(verifyRoot(root),root);
 assert.deepEqual(Object.keys(rawByKey).sort(),Object.keys(proofPins).sort());
 const p=Object.fromEntries(Object.keys(proofPins).map(k=>[k,checked(k,rawByKey[k])]));
 const v=p.composition,old=p.schoolWhole,joint=p.joint;assert.equal(v.sourcePin.revision,pin);assert.equal(v.sourcePin.manifestDigest,manifest);
 const multi=p.school1532;assert.equal(v.summary.selectedInstitutionReplacement,536);assert.equal(v.summary.selectedIndependentAddition,252);assert.equal(multi.rows.length,1532);
 const ownFinal=new Map(),affected=new Set(joint.districts.flatMap(d=>d.nodes.filter(n=>n.kind==='school').map(n=>d.district+'|'+n.sourceKey)));
 for(const d of old.districts) for(const r of d.rows)if(r.candidate&&!affected.has(d.district+'|'+r.sourceId)){const k=d.district+'|'+r.sourceId; assert.ok(!ownFinal.has(k));ownFinal.set(k,{district:d.district,id:r.sourceId,q:r.candidate.q});}
 for(const d of joint.districts)for(const r of d.selected)if(r.id.startsWith('school:')){const k=d.district+'|'+r.id.slice(7);assert.ok(!ownFinal.has(k));ownFinal.set(k,{district:d.district,id:r.id.slice(7),q:r.option.q});}
 const current=[],soft=[];
 const q=(arr,kind,district,id,x)=>{if(!x)return;assert.ok(Array.isArray(x)&&x.length===4&&x.every(Number.isSafeInteger)&&x[2]>0&&x[3]>0);const r=block.streetRect(...x);assert.ok(validRect(r));arr.push({kind,district,id,q:x,rect:r});};
 const rect=(arr,kind,district,id,r)=>{assert.ok(validRect(r));arr.push({kind,district,id,rect:r});};
 for(const r of ownFinal.values())q(current,'schoolWhole',r.district,r.id,r.q);
 for(const r of multi.rows)q(current,'schoolMulti',r.district,r.sourceId+':'+r.kind,r.q);
 const ind=p.industry;
 for(const [kind,arr] of [['factory',decode(ind.currentFactoryPlanarReservations)],['shared',decode(ind.currentSharedPlanarReservations)]])for(const [d,qs] of arr)for(const e of qs)q(current,kind,d,null,e);
 for(const [d,e] of ind.currentFreightPlanarReservations)q(current,'freight',d,null,e);
 for(const e of p['industry-designated'].newGroups)q(current,'designatedIndustry',e.district,null,e.q);
 for(const e of p.civic.currentProspectiveReservations)q(current,'civic',e.district,e.originalCivicId,e.q);
 for(const e of p.fire.qs)q(current,'fire',e[0],null,e[1]);
 for(const e of p.stationInstitution.rows)q(current,'stationInstitutionAlternative',e.district,e.sourceId,e.geometryCandidate?.q);
 for(const [kind,src] of [['station5',p.station5],['station8',p.station8],['station2',p.station2]])for(const e of src.rows){q(current,kind,e.district,e.hostId,e.proposal?.q);for(const c of e.splitProposal?.componentShapes||[])q(current,kind,e.district,e.hostId,c.q);}
 assert.deepEqual(p.stationLast.proposal.q,p.stationLast.ownReservation.q);assert.equal(p.stationLast.ownReservation.targets.length,1);assert.equal(p.stationLast.ownReservation.targets[0].id,p.stationLast.hostId);q(current,'stationOwnPriorReservation',p.stationLast.district,p.stationLast.hostId,p.stationLast.proposal.q);
 for(const e of p.airport2.rows)for(const r of e.candidate.proposedReservationRects)rect(current,'airport',e.district,e.id,r);
 for(const [kind,ar] of [['factorySoft',decode(ind.factorySoftProtectedReservations)],['sharedSoft',decode(ind.sharedSoftProtectedReservations)]])for(const [d,qs] of ar)for(const e of qs)q(soft,kind,d,null,e);
 for(const [d,e] of ind.freightSoftProtectedReservations)q(soft,'freightSoft',d,null,e);
 for(const e of p.civic.softProtectedReservations)q(soft,'civicSoft',e.district,e.originalCivicId,e.q);
 for(const e of p.fire.union)q(soft,'fireSoft',e.district,null,e.q);
 const count=x=>x.reduce((s,r)=>(s[r.kind]=(s[r.kind]||0)+1,s),{});
 assert.equal(ownFinal.size,1822);assert.equal(current.length,12031);assert.equal(soft.length,9272);
 const originalOwnerByKey=new Map(v.rows.map(r=>[r.district+'|'+r.id,r]));
 const retainedStationOwnerRows=current.filter(r=>r.kind.startsWith('station')).map(r=>{const o=originalOwnerByKey.get(r.district+'|'+r.id);assert.ok(o,'exact original host missing');assert.equal(o.mode,'original-scale-in-specified-base','station same owner may not duplicate selected expansion');assert.ok(o.type==='hospital-outpatient-and-ward'||o.type==='multi-tenant-shopping-centre');return {district:r.district,originalId:r.id,kind:r.kind,q:r.q,originalType:o.type,sameOriginalRetained:true,addedToExistingArea:false,physicalReservationReused:r.kind==='stationOwnPriorReservation'};});
 const retainedStationGroups=new Set(retainedStationOwnerRows.map(r=>r.district+'|'+r.originalId));assert.equal(retainedStationOwnerRows.length,40);assert.equal(retainedStationGroups.size,34);
 const selected=v.rows.filter(r=>r.mode==='base-unsigned-replacement-once'||r.proposedPhysicalParts);
 assert.equal(selected.length,788);const ids=new Set();let parts=0;
 const scan=(a,x,hits)=>{for(const b of x){for(const r of a.parts){const area=strictOverlapM2(r,b.rect);if(area>0)hits.push({originalId:a.id,district:a.district,ownerDistrict:b.district,kind:b.kind,ownerId:b.id,q:b.q??null,rectangle:r,external:b.rect,overlapM2:area});}}};
 const currentHits=[],softHits=[];for(const r of selected){assert.ok(!ids.has(r.id),'same original ID may contribute only once');ids.add(r.id);const selection={id:r.id,district:r.district,parts:r.mode==='base-unsigned-replacement-once'?[r.unsignedBaseFootprint]:r.proposedPhysicalParts.slice(1)};assert.ok(selection.parts.length&&selection.parts.every(validRect));parts+=selection.parts.length;scan(selection,current,currentHits);scan(selection,soft,softHits);}
 return {schema:'original-scale-external-projection-review-v1',sourcePin:v.sourcePin,sourcePins:proofPins,nativeSourceHead:originalSourceHead,selectedOriginalIds:ids.size,selectedPhysicalRectangles:parts,currentReservations:count(current),historicalSoftReservations:count(soft),currentCount:current.length,softCount:soft.length,exactCurrentProjectionTests:parts*current.length,exactSoftProjectionTests:parts*soft.length,currentHits,softHits,sameOriginalRetainedStationOwnerGroups:retainedStationGroups.size,sameOriginalRetainedStationPhysicalReservations:retainedStationOwnerRows.length,sameOriginalStationNewReservationRectangles:39,sameOriginalStationReusedPriorReservationRectangles:1,sameOriginalStationCountedTwice:0,sameOriginalRetainedStationOwnerRows:retainedStationOwnerRows,globalCrossDistrict:true,historicalSchoolComponentGeometryOnly:true,coveredExternalProjectionOnly:true,externalReservationIsFormalRight:false,externalAreasNotAddedToComposition:true,otherExternalOwnerGeometryAndPathsNotCertified:true,actualCompletePublisherAuthority:null,sourceOnly:true,...authority};
}
