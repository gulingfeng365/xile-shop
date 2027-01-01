// Read-only bridge from ORIGINAL format-2 enterprise locations and rebuilt
// geometry. An address/closed shop/undeveloped site NEVER grants a lease.
// The original world has no authoritative commercial listing/tenure owner
// in this base, so this adapter publishes status, NOT rentable offers.
import {territories} from '../../site/city2d-territories.js';
import {cities,towns,address,frontage} from '../../site/city2d-jobs.js';
import {byDoor} from '../../site/city2d-development.js';
import {requirePin,sameRevision,buildingSpace} from '../../site/city2d-map-contract.js';
export const commercialSiteReadAuthority=Symbol('original server commercial site read only');
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=256;
const deny=reason=>({ok:false,reason,rows:[],listings:[],complete:false,verifiedVacantCount:null,writes:0,authorizesLease:false});
// Projection is bounded to 128 requested IDs, one authorized district, and
// at most 2000 firms within the containing city. No principal, bank, staff,
// actual tenant ID, licensing party or private store journal is selected.
const SQL=`WITH h AS (
 SELECT version worldVersion,json_extract(body,'$.now') worldMs,body
 FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2
), requested AS(SELECT value id FROM json_each(?1))
SELECT worldVersion,worldMs,
 (SELECT json_group_array(json_object('key',key,'revision',revision,'sector',sector,'opened',opened,'sealed',sealed,'sites',json(sites))) FROM (
  SELECT entity_id key,revision,json_extract(e.body,'$.sector') sector,json_extract(e.body,'$.open') opened,
   coalesce(json_extract(e.body,'$.sealed'),0) sealed,
   json_extract(e.body,'$.sites') sites
  FROM society_entities e WHERE kind='firms' AND json_extract(e.body,'$.city')=?2
  ORDER BY entity_id LIMIT 2001
 )) firms,
 (SELECT json_group_array(json_object('door',d.key,'kind',json_extract(d.value,'$.kind'),
   'phase',json_extract(d.value,'$.phase'))) FROM json_each(h.body,'$.development') d
   JOIN requested r ON r.id=d.key) development,
 (SELECT json_group_array(json_object('door',s.key,'kind',json_extract(s.value,'$.kind'),
   'opened',json_extract(s.value,'$.open'))) FROM json_each(h.body,'$.enterprises') s
   JOIN requested r ON r.id=s.key) enterprises
 FROM h`;
const HEAD=`SELECT version worldVersion,json_extract(body,'$.now') worldMs FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2`;
const parse=v=>{const r=JSON.parse(v);if(!Array.isArray(r))throw Error('invalid projected rows');return r;};
const sameWorld=(a,b)=>a?.worldVersion===b?.worldVersion&&a?.worldMs===b?.worldMs;
function cityClaims(firms,city,requested,version){
 const claims=new Map(),insert=(door,open)=>{if(requested.has(door)){const arr=claims.get(door)??[];arr.push(open);claims.set(door,arr);}};
 for(const f of firms){
  if(!/^(0|[1-9][0-9]{0,6})$/.test(f.key)||!nat(f.revision)||f.revision>version||
    !nat(f.sector)||f.sector>11||![0,1].includes(f.opened)||!nat(f.sealed))throw Error('bad firm evidence');
  const open=f.opened===1&&!f.sealed;
  if(Number(f.key)===city*12+f.sector)insert(address(city,f.sector).id,open);
  if(f.sites!==null){
    if(!Array.isArray(f.sites)||f.sites.length>200||new Set(f.sites).size!==f.sites.length||
      f.sites.some(x=>!nat(x)||x>99999))throw Error('bad frontage evidence');
    for(const n of f.sites)insert(frontage(city,n).id,open);
  }
 }
 return claims;
}
// The official host must supply its original verified createNationalMap owner
// (not a caller-supplied geometry function, echoed pin, or synthetic record).
// owner.view() captures the immutable readSnapshot closure whose pin and
// checked resource digests control every locate call. Only this trusted
// server-side module boundary may supply that owner; no HTTP caller exists.
export async function readCurrentCommercialSites(db,{scope,doors,readPin,mapOwner},authority){
 if(authority!==commercialSiteReadAuthority||!db?.prepare||!scope||!nat(scope.worldVersion)||!scope.worldVersion||!nat(scope.worldMs)||!nat(scope.elapsedMs)||
   towns.length!==63||!Array.isArray(doors)||doors.length>128||doors.some(d=>!id(d))||
   new Set(doors).size!==doors.length||typeof readPin!=='function'||!Object.isFrozen(mapOwner)||typeof mapOwner?.view!=='function')return deny('scope');
 try{
   // Capture only the existing trusted owner scope and exact requested doors.
   // Never let mutation by a concurrent host operation produce a mixed page.
   const rawPin=requirePin(scope.pin),pin=Object.freeze({world:rawPin.world,major:rawPin.major,minor:rawPin.minor,
     frame:rawPin.frame,unitsPerMetre:rawPin.unitsPerMetre,revision:rawPin.revision,manifestDigest:rawPin.manifestDigest});
   const snapshot=Object.freeze({district:scope.district,worldVersion:scope.worldVersion,worldMs:scope.worldMs,elapsedMs:scope.elapsedMs,pin});
   const requested=Object.freeze([...doors]);
   const mapView=mapOwner.view();
   // The ORIGINAL view is immutable, with a closure over the authenticated
   // map root. We compute the public geometry from its actual verified lot;
   // an independently supplied "space" or echo of pin is deliberately absent.
   // Requiring the same owner view also rejects a distinct replacement with
   // an equal pin (e.g. A→B→A during an awaited read).
   if(!mapView||!Object.isFrozen(mapView)||!Object.isFrozen(mapView.pin)||!Object.isFrozen(mapView.manifest)||
      typeof mapView.locate!=='function'||typeof mapView.districtFor!=='function'||!sameRevision(mapView.pin,pin)||
      mapView.manifest.revision!==mapView.pin.revision)return deny('geometry-source-unverified');
   const currentScope=()=>scope.district===snapshot.district&&sameWorld(scope,snapshot)&&scope.elapsedMs===snapshot.elapsedMs&&
     sameRevision(scope.pin,pin)&&doors.length===requested.length&&requested.every((door,index)=>doors[index]===door)&&sameRevision(readPin(),pin)&&mapOwner.view()===mapView;
   const district=territories.find(t=>t.id===snapshot.district&&t.tier==='district'),city=cities.findIndex(t=>t.id===district?.parentId);
   if(city<0)return deny('district');
   if(!currentScope())return deny('map-changed');
   const r=await db.prepare(SQL).bind(JSON.stringify(requested),city).first();
   if(!sameWorld(r,snapshot)||!currentScope())return deny('world-head-changed');
   const f=parse(r.firms),d=parse(r.development),e=parse(r.enterprises);
   if(f.length>2000||d.length>requested.length||e.length>requested.length)return deny('source-over-limit');
   const claims=cityClaims(f,city,new Set(requested),snapshot.worldVersion);
   const developments=new Map(d.map(x=>[x.door,x])),enterprises=new Map(e.map(x=>[x.door,x]));
   if(developments.size!==d.length||enterprises.size!==e.length)return deny('duplicate-source');
   const rows=[];
   for(const door of requested){
     // Do NOT call the mutable owner's global locate here. The captured
     // readSnapshot locates under its own pin and verifies shard digests
     // before returning the lot. Cross-district/missing lot stays unknown.
     const lot=mapView.districtFor(door)===snapshot.district?await mapView.locate(door,pin):null;
     if(!currentScope())return deny('head-changed');
     const space=lot?buildingSpace(lot):null;
     if(!space||space.id!==door||space.district!==snapshot.district||space.kind!=='building'||space.use!=='retail'||
       space.door?.id!==door||!Array.isArray(space.door.point)||space.door.point.length!==2||
       !space.door.point.every(Number.isFinite)||!Number.isFinite(space.usableM2)||space.usableM2<=0){
       rows.push({buildingId:door,registration:'geometry-unverified',rent:null,legalVacancy:null});continue;
     }
     const c=claims.get(door)??[],dev=developments.get(door),ep=enterprises.get(door),original=byDoor.get(door);
     let registration='no-verified-operator';
     const registeredCounter=original?.city===city&&dev?.kind===1&&dev.phase==='open'&&ep?.kind===1&&[0,1].includes(ep.opened);
     if(c.length>1||c.length&&ep)registration='conflicting-registration';
     else if(c.length===1)registration=c[0]?'registered-firm-open':'registered-firm-closed';
     else if(registeredCounter)registration=ep.opened===1?'licensed-counter-open':'licensed-counter-closed';
     else if(ep)registration='counter-registration-unverified';
     else if(dev)registration='development-record-no-lease-right';
     rows.push({buildingId:door,district:snapshot.district,door:[...space.door.point],usableM2:space.usableM2,
       registration,rent:null,legalVacancy:null,commercialTitle:null});
   }
   if(!currentScope())return deny('head-changed');
   const head=await db.prepare(HEAD).first();
   // Recheck pin/scope AFTER the awaited final owner head read, not before it.
   // A map switch during that wait invalidates the entire old result.
   if(!sameWorld(head,snapshot)||!currentScope())return deny('head-changed');
   return {ok:true,source:'original-commercial-location-evidence-v1',district:snapshot.district,pin:snapshot.pin,
     worldVersion:snapshot.worldVersion,elapsedMs:snapshot.elapsedMs,rows,
     // #1678/#1689 may consume this as an explicitly incomplete page.
     // Empty VERIFIED listings is not an actual vacancy census.
     listings:[],complete:false,fromStart:false,cursor:null,verifiedVacantCount:null,
     commercialListingSource:'unavailable',writes:0,authorizesLease:false};
 }catch{return deny('source-unverified');}
}
