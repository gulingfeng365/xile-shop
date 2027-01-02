import {createHash} from 'node:crypto';
const sha=b=>createHash('sha256').update(b).digest('hex');
const ck=(ok,msg)=>{if(!ok)throw new Error(msg)};
const inventory='94fe40a91ad693e5f3e2c3f1eb464f0468817021b0d811097e7b25b7ad6542d4';
const pins=Object.freeze({
pack:['64284f62ca84eda17c1ca8ccc68249263b5cfb9b','40d598489a0671e22ee26c29c54167d6e5618e407c4d7007c9881fe986c9de22',2554],
child:['a6cecf34d3131d88c13f9587d5aaa2c9d4f176ff','acea50442437cb340da95a85a607004a7940d2c68b490a829fa789d93ce1d039',2556],
collision:['87a330185b37c23dd3c9fa0c41b50b61750ea3c9','417ed1c155add20683e5c5048d41861988fa8f64134e947a01d656e254527658',2559],
connectivity:['6c46baf1604916593bbe6c04ce5b7708b948d13d','076f1d5a0d4cd1215631e9c2ae34c899ad195292f09aae6e7be2b52a6deb361c',2561],
owner:['384d3b9bcd006fb88c344e5f0f7d83facde03a6a','820ef3faa7452d97f94be23bb119296fa78f1c27230a9aa6ebb73f18b36381e9',2557],
road:['1706f4a4d52fc65efa9eb21d07e129b03de7d811','07c9be8a25f2327cf79a6adfcf2038389efffca60d164b6a8235eca1c0b924c5',2558],
classifier:['984f8008c5b1c79e500a432d0d7d037ed3aa7450','f027883991e157c6653c65aaea1ba753122f3e2d54a9b203fe4d9f4eed51bb95',2565]
});
export function composeIndoorDraftPrerequisites(inputs){
ck(inputs&&Object.getPrototypeOf(inputs)===Object.prototype&&Reflect.ownKeys(inputs).length===Object.keys(pins).length,'unexpected input');
const o={};for(const [k,p] of Object.entries(pins)){const b=inputs[k];ck(Buffer.isBuffer(b)&&sha(b)===p[1],k+' exact source bytes required');if(k!=='classifier')o[k]=JSON.parse(b);}
const {pack,child,collision,connectivity,owner,road}=o,h=pack.header;
ck(h.sourceOnly&&h.mayActivate===false&&h.profileCount===37&&h.originalLotCount===12341&&h.existingFloorProfileBindingCount===38&&h.distinctExactFloorObjects===8,'pack counts');
const profiles=pack.profiles.map(p=>({oldSpecSHA:p.oldSpecSHA,type:p.originalSignedSpec.type,sourceLots:p.originalExpectedLots,refs:p.changedExistingFloors.map(f=>({level:f.level,pairKey:f.originalNativeFloorSHA+'/'+f.candidateFloorObjectSHA}))}));
const sorted=v=>JSON.stringify([...v].sort((a,b)=>a.oldSpecSHA.localeCompare(b.oldSpecSHA)));
ck(sorted(profiles)===sorted(collision.profiles)&&sorted(profiles)===sorted(connectivity.profiles),'exact profile binding mismatch');
ck(new Set(profiles.map(p=>p.oldSpecSHA)).size===37&&profiles.reduce((s,p)=>s+p.sourceLots,0)===12341&&profiles.reduce((s,p)=>s+p.refs.length,0)===38,'profile coverage');
const keys=profiles.flatMap(p=>p.refs.map(f=>f.pairKey));const pairKeys=v=>JSON.stringify([...new Set(v)].sort());
ck(new Set(keys).size===8&&pairKeys(keys)===pairKeys(collision.uniqueCollisionPairs.map(p=>p.key))&&pairKeys(keys)===pairKeys(connectivity.uniqueConnectivityPairs.map(p=>p.key)),'pair mismatch');
ck(collision.lineage.rawSHA===pins.pack[1]&&connectivity.lineage.rawSHA===pins.pack[1],'pack lineage');
ck(child.lineage.changedOverlay.sha===inventory&&owner.finalInventorySHA===inventory&&road.newInventorySHA===inventory&&road.newRestorationProofSHA===owner.restorationProofSHA,'inventory lineage');
ck([child,collision,connectivity,owner,road].every(v=>v.sourceOnly&&v.mayActivate===false),'non-source input');
ck(child.affectedCounts.exact===2435&&child.priorExactLotsReused===9906&&child.changedDistricts===28&&child.unchangedDistricts===268&&child.finalChildInventory===false&&child.issues.length===0&&child.extra.length===0,'municipal28 proof');
ck(collision.aggregate.oldFreeNewBlockedM2===connectivity.weighted.oldReachableNewBlockedM2&&connectivity.weighted.oldReachableNewClearUnreachableM2===0&&connectivity.weighted.edgeOrVertexNewClearUnreachableProbes===0,'connectivity proof');
ck(collision.actualPlayerConflictCount===null&&connectivity.actualPlayerConflictCount===null&&h.unassignedRoomDoorProposals===2572&&h.unassignedFixtureMarkerProposals===11551,'authority distinction');
return {scope:'source-only indoor cutover prerequisites; never activation authority',sourcePins:Object.fromEntries(Object.entries(pins).map(([k,p])=>[k,{mergedSource:p[0],rawSHA256:p[1],pr:p[2]}])),originalMapPin:h.originalMapPin,municipal28Inventory:inventory,geometry:{originalLots:12341,profiles:37,existingFloorBindings:38,uniquePairs:8,affectedExact:2435,unchangedReused:9906,oldReachableNewBlockedM2:collision.aggregate.oldFreeNewBlockedM2,newClearUnreachableM2:0,newClearUnreachableBoundaryProbes:0,actualPlayerConflictCount:null,unassignedRoomDoorProposals:2572,unassignedFixtureMarkers:11551},publicOwnerLedger:{changedBuildingDoorPairs:owner.counts.originalBuildings,newUnassignedParking:owner.counts.newUnassignedParkingGeometry,actualOwnership:null},roadLedger:{remainingHistorical:road.effectiveCurrentHistoric768Remaining.total,actualRoadAuthority:null},requirements:[{id:'independent-source-review',status:'complete-for-pinned-inputs'},{id:'municipal28-original-frame',status:'complete-for-nonfinal-inventory-only'},{id:'final-current-child-and-road-source',status:'pending-exact-affected-only-recheck'},{id:'formal-room-door-marker-assignment',status:'pending-original-authoritative-owner',actualApproval:null},{id:'retained-coordinate-cutover',status:'pending-original-position-owner-and-policy',actualApproval:null,requiredPolicy:{retainReachedCoordinate:true,saveNonBlocking:true,freezeDuringSync:false,manualReconnectOrRecheck:false,automaticEntryCoreMove:false,delayIncompatibleNewGeometryWhilePreservingExactOldCoordinate:true,actualPrivateOccupancy:null}},{id:'native-serviceFloor-map-contract',status:'pending-original-native-owner-signed-release-approval',actualApproval:null},{id:'official-site-acceptance-and-release',status:'pending',actualAcceptance:null}],allFinalPrerequisitesMet:false,mayActivate:false,formalWriteAuthorized:false,signedMapChanged:false,actualRuntimeBinding:null};
}
