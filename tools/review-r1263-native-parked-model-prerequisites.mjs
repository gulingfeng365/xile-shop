// Current immutable source preflight, not a model sampler or authority provider.
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true}),ck=(x,m)=>{if(!x)throw Error(m)},sha=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s)),x=>x.toString(16).padStart(2,'0')).join('');
const modules=Object.freeze({
 'world63-map296-entry.mjs':['966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d',2917956],
 'world63-map296-runtime.mjs':['bfe1c8b48906de58c6fb66ba8af9b4d4e0bc6a7b6fe08406b57113b202609562',2212509],
 'formal-household-economy.mjs':['a8661ac830fca47b806710d0b14f12779f106c72faa8248115b8e348ee55d244',155068],
 'current-household-coverage-reader.mjs':['f47f680ede60a3b05a00b718f007a058cbb6400bed6dc8e07516449eb505eb19',10777]});
const leaves=Object.freeze({
 'city2d.js':['02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72',961683],
 'city2d-rebuild-population.js':['6a11b972e8f1abfe8e6f8b469e867be3b3d0c0a856f347dc1b3608c195963628',19998],
 'city2d-rebuild-walkers.js':['f7b613bc107b4476a93331b7ec5884b97e14d36ca0e3a7372db6c33a94a69a56',17251],
 'city2d-npc-street-mobility.js':['526b282d25f86e0f1e071adb3f036e89b2f75bf24146b60d1ccdc15fca9469df',29666],
 'city2d-rebuild-world.js':['a1418bcc44ccd575f85cdc9bdcec63d2e456a771991d62b18727c9c16f701e45',18309],
 'city2d-perspective.js':['4a6e2159be037feabafa30097f4a49b0adc15b9e924d52b93f9cb832f965e4cf',110756],
 'city2d-anonymous-current-street-overlay.js':['eeead03f3ae7142802c52572f40f8fb7a6aef04249e99e1cdcdd0f4f78a515b2',10502]});
const anchor=(s,q,m)=>{ck(s.split(q).length===2,'exact source anchor '+m);return s.indexOf(q)};
async function exact(s,[digest,len],name){ck(typeof s==='string'&&enc.encode(s).length===len&&await sha(s)===digest,'exact source '+name);return{sha:digest,bytes:len}}
async function extract(s,name){const k='"/'+name+'":"',i=anchor(s,k,name)+k.length,g=s.slice(i,s.indexOf('"',i));return dec.decode(await new Response(new Blob([Uint8Array.from(atob(g),x=>x.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
// The #2774 proposal is only own-record uniqueness coverage, not a mounted parked-car producer.
// Replaying its exact reviewed literal plan must not change its original null visibility/occupancy contract.
export async function reviewR1263ParkedModelPrerequisites({originalModules,householdCoverageComposer}){
 ck(originalModules instanceof Map,'immutable source module map');
 const pins=[],l=new Map();for(const [name,p] of Object.entries(modules))pins.push({name,...await exact(originalModules.get(name),p,name)});
 const entry=originalModules.get('world63-map296-entry.mjs');for(const [name,p] of Object.entries(leaves)){const raw=await extract(entry,name);pins.push({name,...await exact(raw,p,name)});l.set(name,raw)}
 const c=originalModules.get('formal-household-economy.mjs'),review=householdCoverageComposer;
 ck(typeof review==='string'&&await sha(review)==='c7c1b57b02f21a453842facef0f8fea3fb60f996c6f8913d4e52d3060911e963','exact #2774 independently reviewed composer');
 const mark='const edits=',at=anchor(review,mark,'#2774 edits')+mark.length,end=review.indexOf(';\nexport const exactHouseholdCoverageFull=',at);ck(end>at,'exact #2774 edit list');const edits=JSON.parse(review.slice(at,end));ck(edits.length===5,'five original owner coverage edits');let d=c;
 for(const q of edits){const i=anchor(d,q.old,'#2774 old span');ck(c.slice(q.at,q.end)===q.old,'#2774 exact original coordinates');d=d.slice(0,i)+q.replacement+d.slice(i+q.old.length)}
 ck(await sha(d)==='5410933404936207d0fefb4dcfc93f44b9ffdf76c6ca02f3e7e3b42d37ad3035','exact #2774 candidate');let undo=d;for(const q of [...edits].reverse()){const i=anchor(undo,q.replacement,'#2774 inverse');undo=undo.slice(0,i)+q.old+undo.slice(i+q.replacement.length)}ck(undo===c,'exact #2774 inverse');
 const nulls='sharedDriving:false,grantsDriving:false,parkingOccupancy:null,mapVisibleVehicles:null';anchor(c,nulls,'original owner no visibility');anchor(d,nulls,'#2774 owner no visibility');
 const reader=originalModules.get('current-household-coverage-reader.mjs'),runtime=originalModules.get('world63-map296-runtime.mjs'),city=l.get('city2d.js'),mobility=l.get('city2d-npc-street-mobility.js'),world=l.get('city2d-rebuild-world.js'),perspective=l.get('city2d-perspective.js'),population=l.get('city2d-rebuild-population.js'),walkers=l.get('city2d-rebuild-walkers.js'),overlay=l.get('city2d-anonymous-current-street-overlay.js');
 const checks=[
 ['legacy producer excludes measured tiles',mobility,'if(!tile||tile.rebuild||tile.lake||tile.avenue)continue;'],
 ['legacy pose not native axis',mobility,'heading:bay.dir===1?0:Math.PI,length:bay.length,dir:bay.dir'],
 ['native geometry-only render',perspective,'function measuredParkingRows(blocks,patch){'],
 ['native measured bay source',world,'for(const [index,rect] of b.bays.entries()){'],
 ['native walkway current geometry',world,'onFootway:(u,v)=>!wetAt(u,v)&&(footways.some(r=>contains(r,u,v))||onTransition(u,v))'],
 ['native asphalt and reserved bays',world,'onRoad:(u,v)=>!wetAt(u,v)&&(streetsAt.onRoad(u,v)||parking.some(r=>contains(r,u,v)))'],
 ['signed walker no claims',walkers,'These models do not create households, duties, visits or vehicle claims.'],
 ['anonymous overlay no actors',overlay,'// into interactive crowd, collisions, witnesses, positions, wallets or jobs.'],
 ['viewer current bounded population',population,'q.plans.length<=8'],
 ['sealed model actual positions null',runtime,'actualAttendance:null,actualPositions:null,plans:[]'],
 ['sealed route walk only',runtime,'N.routeProof!=="verified-public-walk-no-car-lane-v1"'],
 ['sealed noninteractive pedestrian plan',runtime,'formalResidence:!1,formalAssignment:!1,formalPurchase:!1,interactable:!1,solid:!1'],
 ['formal coverage aggregated parking evidence',reader,'actualParkingCapacity:null,actualPrivateCarUsage:null,authorizesPurchase:false'],
 ['formal coverage owner-only',reader,"typeof actor==='string'&&actor!==''&&actor===env.XILE_OWNER_UID&&report?.ok===true"],
 ['formal coverage bounded counts',reader,'currentParkingEvidenceRecords:q.currentParkingEvidenceRecords,actualOwnership:null'],
 ['current civilian picture no duplicate body',city,'// Distant current traffic is a view-only projection, not another road body.'],
 ['own parked display legacy fallback',city,'const result=parked?{ok:true,pickup:parked}:chooseRegisteredDepotBay(world,record);'],
 ['rescue pose display not a native occupancy receipt',city,'addRoadBody({...spot,style,angle:spot.angle,parked:true,selfParked:true});']
 ];
 const witnessed=checks.map(([meaning,s,q])=>({meaning,offset:anchor(s,q,meaning),anchor:q}));
 return {format:'r1263-native-anonymous-parked-model-producer-readiness-v1',sourceOnly:true,mayActivate:false,officialAcceptance:false,immutableVersion:'4a1afcb1-6b3b-471b-a9cf-616c2c92e4bf',signedMapRevision:'xl-map-02-05f56dbbb7a3b6f9ac5af2f9',signedManifest:'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27',pins,householdCoverageCandidateSHA:await sha(d),householdCoverageInverse:true,witnessed,
 ownerBoundMeasuredAnonymousParkedProjectionProducer:'missing',actualParkedProjectionCoverage:null,actualBayOccupancy:null,actualVehicleOwnership:null,permittedVisualRows:0,modelOnly:true,formalPresence:false,formalWrites:0,grantsDriving:false,authorizesAllocation:false,canAddCollisionBody:false,canInteract:false,actualOfficialTravel:null,
 requiredOwnerIntegration:[
  {id:'sealed-model-producer',requirement:'Original trusted model owner must supply exact same authenticated current viewer/signed district, epoch/epochAt, seal sequence/digest/time, elapsed current order and expiry; actual distinct anonymous vehicle-specific observed parked state and source identity, not household vehicle totals, pedestrian itinerary, random seed, or owning a personal record. No anonymous household/member identifiers exposed.'},
  {id:'signed-geometry-and-use',requirement:'Original signed map owner must resolve exact district/lot/geometry and measured axis/extent, retain true approved use; visual annotation cannot allocate or represent a real bay as occupied. Real bay occupancy is separately authorized and remains unknown without authoritative current records.'},
  {id:'nonsolid-render-projection',requirement:'Only explicitly authorized public-scene model-only representation, bounded by original viewport/cadence/TTL and scope/revoke/rollback rules, distinct from actual vehicles, non-interactable/nonphysical and no collision, pickup, driving, witnesses, ownership, receipts, or effects. Never source from current owner-private household coverage or garage fallback.'},
  {id:'acceptance',requirement:'Before adding any projection, independently verify exact original producer/source schemas, same scope/identity/geometry, absence/duplicate/stale/revoked/mismatch denials, no collision or real occupancy and official same modern-map browser acceptance; do not synthesize positive rows for missing producer.'}
 ]};
}
