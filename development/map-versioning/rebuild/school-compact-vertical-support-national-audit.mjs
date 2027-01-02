// National static identity-to-profile audit for the 3009 incomplete ordinary schools.
// The same exact original spec may reuse a tested local planar design. Neither
// that design nor this manifest adds a formal school, floor, room or capacity.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openVerifiedSchoolBoundaryContext,expectedSchoolSourcePin} from './school-campus-site-review.mjs';
import {schoolCampusCandidate} from './school-campus-native-candidate.mjs';
import {createCompactSchoolVerticalSupportReader} from './school-compact-vertical-support-candidate.mjs';

const coverageBlob='1b27fd82a43ca9b685acc7a82baaaaba8b33c7b0',coverageSHA='e6c9ecdd3a0601177ed9c2a7b8ca063e539d469a4f150de83cdd8de370f4834f';
const hash=(value)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const gitBlob=(text)=>{const b=Buffer.from(text,'utf8');return createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')};
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const noRights={formalWriteAuthorized:false,mayActivate:false,actualPlacement:null,actualStructures:null,actualStructuralCapacity:null,actualStructuralLoadCapacity:null,actualVerticalClearHeight:null,actualFireEgress:null,actualVerticalAccess:null,actualLandRights:null,actualNewFloorIDs:null,actualNewRoomIDs:null,actualAdditionalAcademicSeats:0,actualOutdoorField:null,actualOutdoorCourt:null};
const provenState='unplaced-planar-geometry-candidate';
export function reviewNationalCompactSchoolProfiles(mapRoot,coverageText){
 if(typeof coverageText!=='string'||gitBlob(coverageText)!==coverageBlob||createHash('sha256').update(coverageText).digest('hex')!==coverageSHA)throw Error('exact original national coverage proof required');
 const coverage=JSON.parse(coverageText),context=openVerifiedSchoolBoundaryContext(mapRoot),reader=createCompactSchoolVerticalSupportReader(mapRoot);
 if(coverage.originalSchools!==5214||coverage.schoolNoComplete!==3009||coverage.sourceOnly!==true||coverage.districts.length!==296||coverage.formalWriteAuthorized!==false)throw Error('original school scope differs');
 const refs=new Map(context.artifact.manifest.districts.map(x=>[x.id,x])),profileMap=new Map(),districts=[],identities=new Set();
 for(const d of coverage.districts){const ids=[...d.priorityNoComplete,...d.fullyOccupiedWholeCampusNoComplete];if(!ids.length)continue;const ref=refs.get(d.district),{view,adminDigest}=context.districtFor(d.district),rows=[];
  if(!ref||ref.adminDigest!==adminDigest)throw Error('original signed district mismatch');
  for(const id of ids){
   const identity=d.district+'/'+id;if(identities.has(identity))throw Error('duplicate original school');identities.add(identity);
   const lot=view.locate(id),native=lot&&schoolCampusCandidate(lot);
   assert.ok(lot&&native&&lot.id===id&&lot.district===d.district&&native.source.buildingId===id&&native.source.district===d.district&&native.existingAcademicSeats===850);
   const spec=lot.spec,key=hash(spec);let group=profileMap.get(key);
   if(!group){
    const result=reader.read(d.district,id);
    assert.ok(result&&result.originalLevels===spec.levels&&result.originalPupilSeats===850&&result.mayActivate===false);
    const existingFloorDigest=hash(result.originalLevelPlans);
    const concept=result.state===provenState?{
      state:provenState,planarGeometryDigest:hash(result.proposedAdditionalLevels),proposedLevels:result.proposedAdditionalLevels.length,
      designDiningSeats:result.designDiningSeats,designIndoorGymClearM2:result.designIndoorGymClearM2
    }:{state:result.state,planarGeometryDigest:null,proposedLevels:0,designDiningSeats:null,designIndoorGymClearM2:null};
    if(spec.levels!==4&&concept.proposedLevels!==0)throw Error('unsupported existing high-rise expansion');
    group={specHash:key,spec,originalFloorPlanDigest:existingFloorDigest,example:{district:d.district,sourceId:id,sourceDigest:ref.digest,adminDigest},concept,identities:0};
    profileMap.set(key,group);
   }else assert.equal(JSON.stringify(spec),JSON.stringify(group.spec));
   group.identities++;
   rows.push({sourceId:id,type:native.source.type,grade:native.source.schoolStage,originalSourceStage:native.source.originalSchoolSourceStage,
     originalFootprint:[...lot.rect],originalThreshold:[...lot.threshold],originalDoor:[...lot.point],originalFacing:lot.facing,
     originalLevels:spec.levels,originalAcademicSeats:native.existingAcademicSeats,originalSpecHash:key,originalFloorPlanDigest:group.originalFloorPlanDigest,
     conceptualProfileDigest:group.concept.planarGeometryDigest,state:group.concept.state,proposedFloorCount:group.concept.proposedLevels,outdoorSpaceStillUnresolved:true,...noRights});
  }
  districts.push({district:d.district,sourceDigest:ref.digest,adminDigest,rows});
 }
 const profiles=[...profileMap.values()],rows=districts.flatMap(d=>d.rows),eligible=rows.filter(r=>r.state===provenState);
 assert.equal(identities.size,3009);assert.equal(rows.length,3009);
 return {scope:'actual-original-national-school-static-identity-profile-continuation-v1',pin:expectedSchoolSourcePin,sourceCoverageGitBlob:coverageBlob,sourceCoverageRawSHA256:coverageSHA,
  actualOriginalSchoolIdentityCount:rows.length,actualOriginalDistrictCount:districts.length,actualOriginalSpecProfileCount:profiles.length,
  originalAcademicSeats:sum(rows,'originalAcademicSeats'),planarConceptCompatibleSchoolCount:eligible.length,
  // Same deterministic geometry function, exact original spec. The complete
  // individual estate operation, structure and fire/vertical system remain unknown.
  representativeOriginalProfilesMeasured:profiles.length,representativeProposedPlanarGeometryCount:profiles.filter(p=>p.concept.state===provenState).length,
  eligibleIdentitiesNotIndividuallyProposed:eligible.length-profiles.filter(p=>p.concept.state===provenState).length,
  existingOtherLevelOrUnresolvedSchoolCount:rows.length-eligible.length,actualPlacedCount:0,profiles,districts,...noRights};
}
