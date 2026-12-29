// Optional server-only follow-up to the existing read-only owner probe.
// Only families whose actual membership AND occupancy were verified enter
// this check. Anonymous C38 quotas never provide a subject or a room key.
import {expectRevision,unitId} from '../../../site/city2d-map-contract.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {readArtifact} from './artifact.mjs';
import {reviewHolderMigration} from './compat-holders.mjs';
import {migrationReviewAuthority} from './compat-owner.mjs';
import {inspectDwelling} from './housing-spaces.mjs';
import {walkHome} from './housing-walk.mjs';

const flags={writes:0,authorizesWrite:false,authorizesHousingRights:false,releaseApproved:false,
  allPrivateSavesVerified:false,actualIncome:null};
const deny=reason=>Object.freeze({ok:false,reason,...flags});

export async function auditHeldHomes(root,input,authority){
  if(authority!==migrationReviewAuthority)return deny('owner-required');
  try{
    const reviewed=await reviewHolderMigration(input,authority);
    if(!reviewed.ok)return deny(reviewed.reason);
    const {families}=reviewed.ownerPlan(authority);
    if(!families.length||families.length!==reviewed.reviewedHouseholds)return deny('no-verified-households');
    const {catalogue,scope,authorizeRead}=input;
    const {pin,readPin}=catalogue;
    expectRevision(readPin(),pin);
    const artifact=readArtifact(root,pin),seen=new Set(),proofs=new Map();
    const totals={households:0,people:0,beds:0,usableM2:0,freeM2:0,walkableM2:0,roomsVisited:0};
    let view;
    for(const h of families){
      const door=h.buildingId??h.door,home=h.targetHome??h.homeId;
      if(view?.district!==h.district)view=openDistrict(artifact.district(h.district));
      const lot=view.locate(door),mapped=catalogue.resolve(h.district,h.homeId);
      if(!mapped?.ok||mapped.home!==h.homeId||mapped.door!==h.door||
        (mapped.targetHome??mapped.home)!==home||(mapped.buildingId??mapped.door)!==door||
        mapped.level!==h.level||lot?.spec.kind!=='housing'||lot.district!==h.district||
        !lot.point.every((n,i)=>n===h.point[i])||seen.has(home))return deny('unverified-household-address');
      seen.add(home);
      const key=JSON.stringify(lot.spec);
      if(!proofs.has(key))proofs.set(key,inspectDwelling(lot.spec));
      const flat=proofs.get(key).units.find(u=>u.floor===h.level&&
        (u.room===null?door:unitId(door,u.room))===home);
      if(!flat||flat.beds!==mapped.plannedBeds||flat.beds<h.members)return deny('unverified-household-capacity');
      const trip=walkHome(view,{door,flat,home,members:h.members});
      totals.households++;
      totals.people+=h.members;
      totals.roomsVisited+=trip.rooms;
      for(const k of ['beds','usableM2','freeM2','walkableM2'])totals[k]+=flat[k];
    }
    if(await authorizeRead(scope,pin)!==true)return deny('review-not-authorized');
    expectRevision(readPin(),artifact.pin);
    return Object.freeze({ok:true,scope:'supplied-verified-households-only',...flags,...totals});
  }catch{return deny('unverified-household-space')}
}
