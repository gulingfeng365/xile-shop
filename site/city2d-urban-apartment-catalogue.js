// On-demand catalogue of real existing urban apartment geometry. The old
// floor/address format is retained. A geometry address is not a deed,
// registered housing right, available lease or permission to enter.
import {blockKey,blockCoords,across,deep} from './city2d-grid.js';
import {originY} from './city2d-region.js';
import {areaAt} from './city2d-atlas.js';
import {urbanFootprint} from './city2d-nation.js';
import {dwellingFloors,residentialUnits} from './city2d-residential-units.js';
import {parseUrbanInteriorKey,planIndependentUrbanFloor,independentInteriorCompatibility,urbanInteriorDesignAuthority as I} from './city2d-urban-independent-interiors.js';
import {planUrbanFamilyOrStudios,urbanFamilyGeometryAuthority as F} from './city2d-urban-family-interiors.js';
export const urbanApartmentCatalogueAuthority=Symbol('actual apartment address geometry only');
const N=n=>Number.isSafeInteger(n)&&n>=0,K=x=>typeof x==='string'&&/^road-[0-9]+$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const scope=Object.freeze({geometryOnly:true,registeredPhysicalUnit:false,actualVacancy:null,actualOwnership:null,actualTenancy:null,actualOccupants:null,mayEnter:false,mayRegister:false,mayAllocate:false,maySignLease:false});
const cityAt=(i,j,tile)=>{const a=areaAt(i,j);if(a)return a.village?null:(N(a.city)?a.city:null);const u=urbanFootprint(i,j);return u&&N(u.city)&&tile.urbanCity===u.city?u.city:null};
function locate(map,door){
 if(!map?.at||!K(door))return null;const id=Number(door.slice(5));if(!N(id)||String(id)!==door.slice(5))return null;const key=Math.floor(id/4),slot=id%4,c=blockCoords(key);
 if(!c||!N(c.i)||!N(c.j)||c.i>=across||c.j>=deep||blockKey(c.i,c.j)!==key||key*4+slot!==id)return null;
 const tile=map.at(c.i*840+420,originY(c.j)+220);if(!tile||tile.key!==key||tile.lake||tile.water||tile.districtSettlement)return null;
 const city=cityAt(c.i,c.j,tile);if(city===null||city>=63)return null;
 const lots=(tile.lots??[]).filter(l=>l.plotId===door);if(lots.length!==1)return null;
 const lot=lots[0];if(lot.use!=='residential'||lot.site||lot.closed||lot.firm!=null||lot.branch!=null||/民宿|旅馆|酒店/.test(lot.name??'')||lot.ruralExistingResidential||lot.ruralSettlement||lot.districtSettlement)return null;
 return {...c,key,slot,city,scope:areaAt(c.i,c.j)?'named-urban-ward':'procedural-urban-envelope',tile,lot};
}
const layoutIdentity=p=>({width:p.width,depth:p.depth,rotate:p.rotate,corridor:p.corridor,landing:p.landing,units:p.units.map(u=>({roomKey:u.roomKey,bounds:u.bounds,door:u.door,corridorDoor:u.corridorDoor,portal:u.portal,width:u.layout.width,height:u.layout.height,entry:u.layout.entry,fixtures:u.layout.fixtures}))});
const familyIdentity=p=>({bedCount:p.bedCount,width:p.width,depth:p.depth,hall:p.hall,entry:p.entry,sanitaryZone:p.sanitaryZone,rooms:p.rooms});
const tuple=(l,door,floor)=>[l.city,l.i,l.j,l.key,l.slot,door,floor,l.lot.w,l.lot.footprint,l.lot.tower?.floors??null,l.lot.levels??null];
// The catalogue uses a reversible source identity for all addresses:
// road-id = four times unique national blockKey + original plot slot.
// No guessed room numbers: only the already physically planned independent
// split or alternative family layout in the real current map.
export async function readUrbanApartmentFloor(map,{door,floor}={},authority,{includeGeometry=false}={}){
 if(authority!==urbanApartmentCatalogueAuthority||!N(floor)||floor<1||floor>999)return null;
 const l=locate(map,door);if(!l||!dwellingFloors(l.lot).includes(floor))return null;
 const p=planUrbanFamilyOrStudios(map,l.tile,l.lot,floor,F);if(!p||(!p.studios&&!p.families.length))return null;
 const all=[...residentialUnits(l.lot)].filter(x=>x.floor===floor).map(x=>x.home);
 if(all.length<1||new Set(all).size!==all.length||p.allRoomKeys.length!==all.length||p.allRoomKeys.some((k,i)=>all[i]!==k)||p.legacyFloorKey!==door+':'+floor)return null;
 const sourceIdentity=tuple(l,door,floor),common={...scope,city:l.city,i:l.i,j:l.j,blockKey:l.key,plotSlot:l.slot,door,floor,floorKey:p.legacyFloorKey,exclusiveGroup:p.exclusiveGroup,origin:l.scope,existingFloorKeyUnchanged:true,sourceIdentity};
 const alternatives=[];
 if(p.studios){
  const plan=p.studios.layout;
  if(plan.legacyFloorKey!==common.floorKey||new Set(plan.units.map(u=>u.roomKey)).size!==plan.units.length||plan.units.length<2||plan.units.some(u=>!all.includes(u.roomKey)||u.homeId!==u.roomKey||u.layout.verifiedIndependentBeds!==1||u.layout.reachablePrivateSanitaryZone!==true))return null;
  const geometrySha=await hash([sourceIdentity,'independent-studios',layoutIdentity(plan)]);
  const units=plan.units.map(u=>({...scope,homeId:u.homeId,roomKey:u.roomKey,room:u.room,door,floor,floorKey:common.floorKey,exclusiveGroup:common.exclusiveGroup,layoutKind:'independent-studios',geometrySha,verifiedIndependentBeds:1,privateSanitarySpaceVerified:true,sanitaryOperational:false,areaM2:u.layout.floorAreaM2,newIndependentRoom:u.room!==floor+'01',addressKey:u.homeId}));
  alternatives.push({kind:'independent-studios',geometrySha,units,unitCount:units.length,bedPlaces:units.length,consumesAllFloorRights:true,...(includeGeometry?{previewGeometry:plan}:{})});
 }
 for(const x of p.families){const geometrySha=await hash([sourceIdentity,'whole-floor-family',familyIdentity(x)]);alternatives.push({kind:'whole-floor-family',geometrySha,householdBedCapacity:x.householdBedCapacity,unitCount:1,bedPlaces:x.householdBedCapacity,consumesAllFloorRights:true,reservedRoomKeys:all.slice(),units:[{...scope,homeId:x.homeId,roomKey:x.homeId,room:floor+'01',door,floor,floorKey:common.floorKey,exclusiveGroup:common.exclusiveGroup,layoutKind:'whole-floor-family',geometrySha,verifiedIndependentBeds:x.householdBedCapacity,newIndependentRoom:false,addressKey:x.homeId}],...(includeGeometry?{previewGeometry:x}:{})})}
 const split=alternatives.find(x=>x.kind==='independent-studios');
 return {...common,allOriginalNumberedRoomKeys:all,alternatives,mutuallyExclusive:true,additionalIndependentRoomKeys:split?.units.filter(x=>x.newIndependentRoom).length??0,maximumIndependentApartmentCount:split?.unitCount??1,maximumFamilyBeds:p.maxFamilyBeds,sourceProofSha:await hash([sourceIdentity,all,alternatives.map(x=>[x.kind,x.geometrySha,x.units.map(u=>u.homeId)])])};
}
export async function resolveUrbanApartmentAddress(map,{homeId,layoutKind,familyBeds}={},authority,opts={}){
 if(authority!==urbanApartmentCatalogueAuthority)return null;
 const a=parseUrbanInteriorKey(homeId);if(!a||a.kind!=='independent-room'||!['independent-studios','whole-floor-family'].includes(layoutKind))return null;
 const floor=await readUrbanApartmentFloor(map,{door:a.door,floor:a.floor},authority,opts);if(!floor)return null;
 const group=floor.alternatives.find(x=>x.kind===layoutKind&&(layoutKind!=='whole-floor-family'||x.householdBedCapacity===familyBeds));
 const unit=group?.units.find(u=>u.homeId===homeId);return unit?{...unit,sourceProofSha:floor.sourceProofSha,city:floor.city,i:floor.i,j:floor.j,blockKey:floor.blockKey,plotSlot:floor.plotSlot,origin:floor.origin,sourceIdentity:floor.sourceIdentity,mutuallyExclusive:true,...(opts.includeGeometry?{previewGeometry:group.previewGeometry}:{})}:null;
}
// An existing legacy floor or ambiguous saved/registered right blocks future
// conversion. Read-only evaluation does not turn it into a formal register.
export async function apartmentConversionReview(map,q,proof,authority){
 if(authority!==urbanApartmentCatalogueAuthority)return null;
 const floor=await readUrbanApartmentFloor(map,q,authority,{includeGeometry:true}),split=floor?.alternatives.find(x=>x.kind==='independent-studios');if(!split||proof?.geometrySha!==split.geometrySha||proof?.sourceProofSha!==floor.sourceProofSha)return {ok:false,reason:'current-address-or-geometry-unverified',...scope};
 const r=independentInteriorCompatibility(split.previewGeometry,proof,I);return {...r,...scope,geometrySha:split.geometrySha,sourceProofSha:floor.sourceProofSha,requiresDomainOwnerCommit:true};
}
// A single actual national tile is a deterministic bounded catalog shard.
// Clients or workers can request neighboring shards without materializing
// millions of addresses at startup. All returned floor groups are separate.
export async function readUrbanApartmentTileShard(map,{i,j}={},authority,{includeGeometry=false,maxGroups=256,afterFloorKey=null}={}){
 if(authority!==urbanApartmentCatalogueAuthority||!N(i)||!N(j)||i>=across||j>=deep||!N(maxGroups)||maxGroups<1||maxGroups>256||(afterFloorKey!==null&&parseUrbanInteriorKey(afterFloorKey)?.kind!=='legacy-floor'))return null;
 const tile=map?.at?.(i*840+420,originY(j)+220);
 if(!tile||tile.key!==blockKey(i,j)||tile.lake||tile.water||tile.districtSettlement||cityAt(i,j,tile)===null)return {...scope,i,j,groups:[],coveredUrban:false,complete:true};
 const groups=[],seen=new Set();let cursorSeen=afterFloorKey===null;for(const l of (tile.lots??[]).slice().sort((a,b)=>String(a.plotId).localeCompare(String(b.plotId)))){if(!K(l.plotId))continue;const door=l.plotId,loc=locate(map,door);if(!loc||loc.i!==i||loc.j!==j)continue;for(const floor of dwellingFloors(l)){const p=await readUrbanApartmentFloor(map,{door,floor},authority,{includeGeometry});if(!p)continue;if(seen.has(p.floorKey))throw Error('duplicate urban floor key');seen.add(p.floorKey);if(!cursorSeen){if(p.floorKey===afterFloorKey)cursorSeen=true;continue}if(groups.length===maxGroups)return {...scope,i,j,groups,coveredUrban:true,complete:false,nextAfterFloorKey:groups.at(-1).floorKey,shardProofSha:await hash(groups.map(g=>[g.floorKey,g.sourceProofSha]))};groups.push(p)}}
 if(!cursorSeen)return null;
 return {...scope,i,j,groups,coveredUrban:true,complete:true,groupCount:groups.length,additionalIndependentRoomKeys:groups.reduce((n,g)=>n+g.additionalIndependentRoomKeys,0),maximumIndependentApartmentCount:groups.reduce((n,g)=>n+g.maximumIndependentApartmentCount,0),shardProofSha:await hash(groups.map(g=>[g.floorKey,g.sourceProofSha]))};
}
