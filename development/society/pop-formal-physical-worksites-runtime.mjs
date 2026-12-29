// Read-only nationwide physical workplace inventory from existing formal units.
// The owner must supply canonical shared map binding and one consistent official
// snapshot. No user input can create authority. Stations are shared across roles,
// not individual seats available for hiring, and never payroll authorization.
export const physicalWorksiteReadAuthority=Symbol('existing formal worksite read only');
const nat=(x,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
const key=(x)=>typeof x==='string'&&x.length>0&&x.length<=160;
const fail=reason=>({ok:false,reason,writes:0,authorizesEmployment:false,authorizesPay:false});
function bucket(){return {actualUnits:0,openUnits:0,advertisingUnits:0,canonicalUnitCandidates:0,registeredFrontSites:0,verifiedSites:0,verifiedPhysicalUnits:0,unverifiedPhysicalUnits:0,verifiedFloors:0,uniqueWorkstations:0,baseRoleStationCompatibility:[0,0,0,0,0],specialtyRoleStationCompatibility:{},actualVacancies:null,approvedPayrollBudget:null,currentAttendance:null}}
let geometryCache=null;
function mapReader(snapshot,b,fronts){const key=JSON.stringify([snapshot.works??{},snapshot.development??{},[...fronts.entries()]]);if(key.length>2000000)throw Error('map state too large');if(geometryCache?.key===key&&geometryCache.bindings===b)return geometryCache;const map=b.expand(b.region(b.simulate(0)),0,()=>{});map.syncWorks(snapshot.works??{});map.syncSites(snapshot.development??{});if(fronts.size)map.syncFronts(fronts);return geometryCache={key,bindings:b,map,spaces:new Map()}}
function spaceAt(cache,b,id,floor){const k=id+':'+floor;if(!cache.spaces.has(k)){if(cache.spaces.size>=6000)throw Error('map capacity bound');cache.spaces.set(k,b.workplaceSpace(cache.map,id,floor))}return cache.spaces.get(k)}
function inc(a,k,n=1){a[k]+=n;if(!nat(a[k]))throw Error('overflow')}
export function projectFormalPhysicalWorksites(snapshot,bindings,authority){
 if(authority!==physicalWorksiteReadAuthority||!nat(snapshot?.version)||snapshot.version===0||!nat(snapshot?.worldMs)||snapshot.worldMs===0||!Array.isArray(snapshot?.units)||!snapshot.units.length||snapshot.units.length>20000||!bindings||!['region','simulate','expand','address','workplaceSpace','jobAt'].every(k=>typeof bindings[k]==='function')||bindings.towns?.length!==63)return fail('missing-formal-snapshot-or-map');
 try{
  const fronts=new Map(),frontLocations=new Map(),frontCollisions=new Set(),preKeys=new Set();
  for(const f of snapshot.units){if(!key(f.firmKey)||!/^(0|[1-9][0-9]{0,6})$/.test(f.firmKey)||preKeys.has(f.firmKey)||!nat(f.revision,snapshot.version)||!nat(f.city,62)||!nat(f.sector,11)||![0,1].includes(f.opened)||![0,1].includes(f.hiring)||!nat(f.sealed))return fail('invalid-formal-unit');preKeys.add(f.firmKey);
   if(f.siteIndices===null||f.siteIndices===undefined)continue;
   if(!Array.isArray(f.siteIndices)||f.siteIndices.length>128||new Set(f.siteIndices).size!==f.siteIndices.length||f.siteIndices.some(i=>!nat(i,99999))||f.siteIndices.length&&(!key(f.siteName)||!(f.form==null||key(f.form))))return fail('invalid-formal-frontage');
   if(!f.siteIndices.length)continue;fronts.set(Number(f.firmKey),{city:f.city,sector:f.sector,name:f.siteName,form:f.form??undefined,open:!!f.opened,sealed:f.sealed,sites:f.siteIndices.slice()});
   for(const i of f.siteIndices){const id='front-'+f.city+'-'+i;if(frontLocations.has(id))frontCollisions.add(id);else frontLocations.set(id,f.firmKey)}
  }
  const geo=mapReader(snapshot,bindings,fronts);
  const all=bucket(),sectors=Array.from({length:12},(_,sector)=>({sector,...bucket()})),cities=Array.from({length:63},(_,city)=>({city,...bucket()})),citySectors=Array.from({length:63},(_,city)=>Array.from({length:12},(_,sector)=>({city,sector,...bucket()})));
  const units=new Set(),stationIds=new Set(),reasons={nonCanonicalFirm:0,missingCanonicalSite:0,invalidRoleQuote:0,invalidFloorOrStation:0,frontCollision:0,frontClosedOrSealed:0,unresolvedFront:0,frontFirmMismatch:0},byUnit=[];
  for(const f of snapshot.units){
   if(!key(f.firmKey)||!/^(0|[1-9][0-9]{0,6})$/.test(f.firmKey)||units.has(f.firmKey)||!nat(f.revision,snapshot.version)||!nat(f.city,62)||!nat(f.sector,11)||![0,1].includes(f.opened)||![0,1].includes(f.hiring)||!nat(f.sealed))return fail('invalid-formal-unit');
   units.add(f.firmKey);const targets=[all,sectors[f.sector],cities[f.city],citySectors[f.city][f.sector]],open=!!f.opened&&!f.sealed;
   for(const a of targets){inc(a,'actualUnits');if(open)inc(a,'openUnits');if(open&&f.hiring)inc(a,'advertisingUnits')}
   const canonical=Number(f.firmKey)===f.city*12+f.sector;
   if(canonical)for(const a of targets)inc(a,'canonicalUnitCandidates');
   const account=reason=>{reasons[reason]++;for(const a of targets)inc(a,'unverifiedPhysicalUnits')};
   const claimed=fronts.get(Number(f.firmKey)),sites=[];
   if(canonical){const loc=bindings.address(f.city,f.sector);if(!key(loc?.id)||loc.id!==`district-${f.city}-${f.sector}`){account('missingCanonicalSite');continue}sites.push({id:loc.id,front:false})}
   if(claimed){for(const i of claimed.sites)sites.push({id:'front-'+f.city+'-'+i,front:true});for(const a of targets)inc(a,'registeredFrontSites',claimed.sites.length)}
   if(!sites.length){account('nonCanonicalFirm');continue}
   const job=Array.from({length:5},(_,i)=>bindings.jobAt({sector:f.sector,city:f.city,form:f.form??undefined},i));if(job.some(x=>!key(x?.title)||!nat(x?.pay)||x.pay===0)){account('invalidRoleQuote');continue}
   const found=[],local=new Set();let reason=null;
   for(const site of sites){if(site.front&&frontCollisions.has(site.id)){reason='frontCollision';break}if(site.front&&!open){reason='frontClosedOrSealed';break}
    const first=spaceAt(geo,bindings,site.id,1);if(!first){reason=site.front?'unresolvedFront':'missingCanonicalSite';break}
    if(site.front&&(first.type!=='firm'||geo.map.venues?.get(site.id)?.firm!==Number(f.firmKey))){reason='frontFirmMismatch';break}
    if(!nat(first.top,3)||first.top===0){reason='invalidFloorOrStation';break}
    for(let floor=1;floor<=first.top;floor++){const space=floor===1?first:spaceAt(geo,bindings,site.id,floor);if(!space||space.scope!=='world63-workplace-v1'||space.city!==f.city||space.sector!==f.sector||space.plotId!==site.id||space.floor!==floor||space.top!==first.top||space.formalPresence!==false||!Array.isArray(space.stations)||!nat(space.capacity)){reason='invalidFloorOrStation';break}
     const stations=[];for(const st of space.stations){if(!key(st.id)||local.has(st.id)||stationIds.has(st.id)||st.room!==space.room||st.capacity!==1||!Array.isArray(st.roles)||new Set(st.roles).size!==st.roles.length||st.roles.some(r=>!/^base:[0-4]$|^extra:[a-z0-9-]+$/.test(r))){reason='invalidFloorOrStation';break}local.add(st.id);if(st.roles.length)stations.push(st)}if(reason||stations.length!==space.capacity){reason='invalidFloorOrStation';break}found.push(stations)}
    if(reason)break;
   }
   if(reason){account(reason);continue}
   for(const id of local)stationIds.add(id);
   const flat=found.flat(),roles=Array(5).fill(0),special={};for(const st of flat)for(const r of st.roles){if(r.startsWith('base:'))roles[Number(r.slice(5))]++;else special[r]=(special[r]??0)+1}
   for(const a of targets){inc(a,'verifiedPhysicalUnits');inc(a,'verifiedSites',sites.length);inc(a,'verifiedFloors',found.length);inc(a,'uniqueWorkstations',flat.length);roles.forEach((n,i)=>a.baseRoleStationCompatibility[i]+=n);for(const [r,n]of Object.entries(special))a.specialtyRoleStationCompatibility[r]=(a.specialtyRoleStationCompatibility[r]??0)+n}
   byUnit.push({firmKey:f.firmKey,city:f.city,sector:f.sector,revision:f.revision,physicalFloors:found.length,uniqueWorkstations:flat.length,baseRoleStationCompatibility:roles,open,advertising:open&&!!f.hiring,actualVacancy:null});
  }
  for(const a of [all,...sectors,...cities,...citySectors.flat()])if(a.verifiedPhysicalUnits+a.unverifiedPhysicalUnits!==a.actualUnits)return fail('conservation');
  return {ok:true,source:'existing-formal-unit-and-shared-canonical-map',worldVersion:snapshot.version,worldMs:snapshot.worldMs,all,sectors,cities,citySectors,missingReasons:reasons,byUnit,coverage:{canonicalAndRegisteredFrontsOnly:true,roleCompatibilityCountsAreNotAdditive:true,noCurrentOccupancyReservationsOrShiftProof:true,allRecordedSitesMustVerify:true,filingWithoutPhysicalLocationRemainsUnknown:true},writes:0,authorizesEmployment:false,authorizesPay:false};
 }catch{return fail('worksite-read-unavailable')}
}

// One SELECT statement provides a single consistent snapshot. No user-controlled SQL or writes.
const PHYSICAL_SQL=`WITH h AS(SELECT version,json_extract(body,'$.now') worldMs,json_extract(body,'$.works') works,json_extract(body,'$.development') development FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2) SELECT version,worldMs,works,development,(SELECT json_group_array(json_object('firmKey',entity_id,'revision',revision,'city',json_extract(body,'$.city'),'sector',json_extract(body,'$.sector'),'opened',json_extract(body,'$.open'),'hiring',json_extract(body,'$.hiring'),'sealed',coalesce(json_extract(body,'$.sealed'),0),'siteIndices',json_extract(body,'$.sites'),'siteName',CASE WHEN json_type(body,'$.sites')='array' THEN json_extract(body,'$.name') ELSE NULL END,'form',json_extract(body,'$.form'))) FROM society_entities WHERE kind='firms') units FROM h`;
export async function readFormalPhysicalWorksites(db,bindings,authority){if(authority!==physicalWorksiteReadAuthority||!db?.prepare)return fail('invalid-read-authority');try{const r=await db.prepare(PHYSICAL_SQL).first();if(!r)return fail('formal-snapshot-unavailable');const readObj=v=>{if(v===null)return {};const o=JSON.parse(v);if(!o||typeof o!=='object'||Array.isArray(o))throw Error('invalid-world-map-state');return o};return projectFormalPhysicalWorksites({version:r.version,worldMs:r.worldMs,works:readObj(r.works),development:readObj(r.development),units:JSON.parse(r.units)},bindings,authority)}catch{return fail('formal-worksite-read-unavailable')}}

// Lazy independent national physical site feed. Shared map binding is injected
// from the one official public-services module; no additional map bundle.
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',Vary:'Cookie'},deny=(reason,status)=>Response.json({ok:false,reason,writes:0},{status,headers});
let bindings=null;
const matches=(r,a)=>r?.ok===true&&r.worldVersion===a?.world?.version&&r.worldMs===a?.world?.processedMs;
// GET-only persisted-world authorization snapshot. The caller already resolved
// a current session through the original authorize function. Do not read the
// display clock or bank state for occupation/site catalog reads. No mutation
// owner receives this object; existing action authorization remains unchanged.
async function readCommittedOccupationReadAuthority(env,uid){
 if(typeof uid!=='string'||!uid||!env?.XILE_DB?.prepare)return null;
 try{
  const r=await env.XILE_DB.prepare(`SELECT u.id uid,w.version,json_extract(w.body,'$.now') processedMs
    FROM users u CROSS JOIN society_world w WHERE u.id=? AND w.singleton=1
    AND json_valid(w.body) AND json_extract(w.body,'$.format')=2
    AND json_type(w.body,'$.now')='integer'`).bind(uid).first();
  return r?.uid===uid&&Number.isSafeInteger(r.version)&&r.version>0&&Number.isSafeInteger(r.processedMs)&&r.processedMs>=0
   ?Object.freeze({ok:true,uid,world:Object.freeze({version:r.version,processedMs:r.processedMs})}):null;
 }catch{return null}
}
export async function fetchFormalPhysicalWorksites(request,env,{authorize,readAuthority,sharedMapBindings}={}){
 const u=new URL(request.url);
 if(u.pathname!=='/api/world/world63/society')return deny('route',404);
 if(request.method!=='GET')return deny('read-only',405);
 if(request.headers.get('X-Xile-Map-Mode')!=='national-63'||env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env?.SOCIETY!=='enabled'||!env.XILE_DB?.prepare)return deny('formal-scope',403);
 const q=u.searchParams,city=Number(q.get('city'));
 if(q.get('feed')!=='occupation-physical-worksites'||[...q.keys()].some(k=>!['feed','city'].includes(k)||q.getAll(k).length!==1)||!q.has('city')||!/^(0|[1-9][0-9]?)$/.test(q.get('city'))||city>62)return deny('query',400);
 try{const uid=await authorize?.(request,env);if(uid instanceof Response)return uid;if(typeof uid!=='string'||!uid)return deny('authentication',401);let auth=await readCommittedOccupationReadAuthority(env,uid);if(!auth?.ok||auth.uid!==uid)return deny('authority',409);
  if(!bindings)bindings=sharedMapBindings();if(!bindings)return deny('map-unavailable',503);
  let r=await readFormalPhysicalWorksites(env.XILE_DB,bindings,physicalWorksiteReadAuthority);
  if(!matches(r,auth)){if(!r?.ok||r.worldVersion<=auth.world.version)return deny('snapshot-unavailable',409);auth=await readCommittedOccupationReadAuthority(env,uid);if(auth?.uid!==uid||!matches(r,auth))return deny('head-changed',409)}
  return Response.json({ok:true,domain:'formal-physical-worksites-read-v1',worldVersion:r.worldVersion,worldMs:r.worldMs,all:r.all,sectors:r.sectors,cities:r.cities,selectedCity:r.cities[city],selectedCitySectors:r.citySectors[city],missingReasons:r.missingReasons,coverage:r.coverage,readOnly:true,snapshotTimeBasis:'committed-world-head',displayClockRequired:false,writes:0,authorizesPay:false,authorizesEmployment:false},{headers})
 }catch{return deny('read-unavailable',503)}
}
