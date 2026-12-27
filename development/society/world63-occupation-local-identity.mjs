// Server-side evidence for existing procedural permanent residents (local-*).
// A stable routine/address is not a verified civil registry entry, age,
// citizenship or employment appointment. Never create a CID or increment POP.
import {identity,routinePhase,locate} from '../../site/city2d-routine.js';
// Use the same atlas module instance as city2d-roam and city2d-routine.
// Home and tile settlement checks below intentionally require the same object.
import {areaAt} from '../../site/city2d-atlas.js?v=w63owner2-r149-pr71';
import {blockResidentCount} from '../../site/city2d-settlement-population.js';
import {region,simulate,width,originY} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {national} from '../../site/city2d-grid.js';
import {blocker} from '../../site/city2d-geometry.js';

const source='packaged-national-map-routine-v1';
const fail=code=>({ok:false,code});
let packagedMap;
const map=()=>packagedMap??=(expand(region(simulate(0)),0,()=>{}));
const finitePoint=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const equalPoint=(a,b)=>finitePoint(a)&&finitePoint(b)&&a[0]===b[0]&&a[1]===b[1];
// The server reconstructs exactly the same base world geometry used by the
// browser routine. It does not trust a browser-submitted household, coordinates,
// NPC name, job, civil fields or claimed map object. Runtime alterations are
// absent from this base map; activation needs the current topology as well.
export function readLocalResidentEvidence({city,localId}={}){
 if(!national)return fail('national-map-unavailable');
 if(!Number.isSafeInteger(city)||city<0||city>=63||typeof localId!=='string'||localId.length>30||
 !/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/.test(localId))return fail('invalid-scope');
 try{
  const p=identity(localId);
  if(!p||p.id!==localId||p.city!==city||p.visitor||p.occasional||p.old||p.index!=null||
   !Number.isSafeInteger(p.slot)||p.slot<0||p.slot>=blockResidentCount(p.i,p.j)||
   typeof p.name!=='string'||!p.name||typeof p.student!=='boolean')return fail('unverified-map-resident');
  const area=areaAt(p.i,p.j),world=map();
  if(!area||area.city!==city)return fail('unverified-settlement');
  const tile=world.at(p.i*width,originY(p.j));
  if(!tile||tile.place?.area!==area||!Array.isArray(tile.lots))return fail('unverified-home-tile');
  // The legacy block routine may fallback to lots[1] even when it is an
  // office. Never attest non-residential fallback as a home.
  const house=tile.lots.find(l=>l.use==='residential');
  if(!house||house.closed||typeof house.plotId!=='string'||!house.plotId||house.address?.area!==area||
    house.address?.i!==p.i||house.address?.j!==p.j)return fail('unverified-residential-lot');
  const stop=tile.stops?.[house.plotId],door=stop?.slice(0,2),room=house.plotId+':1';
  if(!finitePoint(door)||world.venues.get(house.plotId)!==house||blocker('street',...door,world,true))
   return fail('unverified-residential-entrance');
  // Read a real routine rest window rather than treating a catalogue lot
  // or guessed path as the NPC's residence. No simulation clock is mutated.
  let restAt=0;
  while(restAt<86400000&&routinePhase(p,restAt).index!==7)restAt+=3600000;
  if(restAt>=86400000)return fail('no-home-routine-window');
  const q=locate(world,p,restAt,[],{},false);
  if(!q||q.id!==p.id||q.city!==city||q.room!==room||q.entrance!==room||
    q.home!==house.name||!equalPoint(q.door,door))return fail('home-routine-mismatch');
  const areaKey=city+':'+area.i+':'+area.j+':'+(area.village?'village':'ward');
  return {ok:true,scope:'world63-local-resident-evidence-v1',source,localId:p.id,id:p.id,city,slot:p.slot,
   mapIdentity:{id:p.id,city,i:p.i,j:p.j,slot:p.slot,name:p.name,student:p.student,role:p.role,areaKey},
   home:{plotId:house.plotId,room,door:[...door],city,districtId:null,name:house.name,
    settlement:{key:areaKey,i:area.i,j:area.j,name:area.name,village:!!area.village,n:area.n}},
   // These are claims about the exact bundled base scene, not the current
   // live roadworks/development layer or a formal civil home address.
   mapIdentityVerified:true,mapResidenceVerified:true,routineProof:{phase:'home-rest',sampleWorldMs:restAt,baseMapOnly:true},
   formal:false,cid:null,generation:null,civilVerified:false,residenceVerified:false,
   registeredEmployment:null,assignmentVerified:false,dispatchEligible:false,materialized:false,
   addedPopulation:0,blocked:['civil-identity-unverified','home-district-unverified','age-qualification-unverified','current-topology-unverified','cohort-membership-unverified']};
 }catch{return fail('map-evidence-unavailable')}
}
