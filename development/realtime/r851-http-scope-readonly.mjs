// Read-only exact R850 #1420 HTTP fallback scope/room lifetime candidate.
// Does not enable Area transport or install bindings, publish or write D1.
export default async()=>{
const signedHousing66=[
  "/city2d-alignment.js",
  "/city2d-associations.js",
  "/city2d-atlas.js",
  "/city2d-boulevard.js",
  "/city2d-catalog.js",
  "/city2d-cities.js",
  "/city2d-coachwork.js",
  "/city2d-corridors.js",
  "/city2d-depot-title.js",
  "/city2d-development.js",
  "/city2d-district-infill-geography.js",
  "/city2d-district-infill-manifest.js",
  "/city2d-district-infill-polygons.js",
  "/city2d-district-infill.js",
  "/city2d-drive-ground.js",
  "/city2d-engine.mjs",
  "/city2d-farm-sites.js",
  "/city2d-fleet.js",
  "/city2d-g102-cabin.js",
  "/city2d-geometry.js",
  "/city2d-grid.js",
  "/city2d-hubs.js",
  "/city2d-institutions.js",
  "/city2d-jobs.js",
  "/city2d-junction.js",
  "/city2d-landscape.js",
  "/city2d-law.js",
  "/city2d-market.js",
  "/city2d-nation-data.js",
  "/city2d-nation.js",
  "/city2d-national-cover.js",
  "/city2d-network.js",
  "/city2d-parcels.js",
  "/city2d-projection.js",
  "/city2d-rail-cover.js",
  "/city2d-rail-land.js",
  "/city2d-rail-resume.js",
  "/city2d-rail-time.js",
  "/city2d-reading.js",
  "/city2d-region.js",
  "/city2d-residential-units.js",
  "/city2d-roam.js",
  "/city2d-rural-district-shard-loader.js",
  "/city2d-rural-existing-manifest.js",
  "/city2d-rural-existing.js",
  "/city2d-rural-family-interior.js",
  "/city2d-rural-feeder-manifest.js",
  "/city2d-rural-feeder-mount.js",
  "/city2d-rural-feeder.js",
  "/city2d-rural-housing-manifest.js",
  "/city2d-rural-housing-mount.js",
  "/city2d-rural-housing.js",
  "/city2d-rural-interior.js",
  "/city2d-rural-parcel-mount.js",
  "/city2d-rural-shard-index.js",
  "/city2d-rural-terrain-gate.js",
  "/city2d-schools.js",
  "/city2d-service.js",
  "/city2d-streets.js",
  "/city2d-territories.js",
  "/city2d-towers.js",
  "/city2d-traffic-panic.js",
  "/city2d-traffic.js",
  "/city2d-vehicle-lights.js",
  "/city2d-vehicles.js",
  "/city2d-works.js"
];

const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const unpack=async s=>new Response(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
async function pack(s){const bytes=new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let b='';for(let i=0;i<bytes.length;i+=8192)b+=String.fromCharCode(...bytes.slice(i,i+8192));return btoa(b)}


const path='/accounts/'+accountId+'/workers/scripts/xile-world63-official';
const deployment=await cloudflare.request({method:'GET',path:path+'/deployments'});
const active=deployment.result.deployments[0];
if(active.versions.length!==1||active.versions[0].version_id!=="b46f7b4f-7bd6-4514-b7a3-08086cd9753e"||active.versions[0].percentage!==100)throw Error('not exact active R850');
const x=await cloudflare.request({method:'GET',path:path+'/content/v2'}),t=typeof x==='string'?x:new TextDecoder().decode(x),boundary=t.slice(0,t.indexOf('\r\n'));
const parts=t.split(boundary).filter(q=>/name="[^"]+"/.test(q)).map(q=>{const i=q.indexOf('\r\n\r\n');return{name:q.slice(0,i).match(/name="([^"]+)"/)[1],code:q.slice(i+4,-2)}});
const main=parts.find(q=>q.code.includes('"/city2d.js":"H4sI'));
if(parts.length!==43||!main||await sha(main.code)!=="884241e8a791df49a3da105ae9573b6a3e4d1567caae771f7c14dfb625946c47")throw Error('exact R850 parent required');
const modulesBefore=await Promise.all(parts.map(async q=>({name:q.name,sha:await sha(q.code)})));

const slotsOf=m=>new Map([...m.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
const slots=slotsOf(main.code),original=slots;
if(slots.size!==267||original.size!==267)throw Error('asset count');

const steps=[
  [
    " let active=false,alias='',pending=false,sequence=0,routines={},signals=[],legal=[],legalStage;\n let acknowledged=null;",
    " let active=false,alias='',pending=false,sequence=0,routines={},signals=[],legal=[],legalStage;\n // A nearby frame is valid for one observed role and room only. This is\n // an HTTP fallback display/interaction cache, not movement authority.\n let peerContext=null,peerEpoch=0;\n function discardPeers(){peers.clear();peerEpoch++}\n function observePeerContext(sample=position(),scope=currentScope()){\n  const visible=!document.hidden&&!!enabled();\n  if(!peerContext||peerContext.scope!==scope||peerContext.room!==sample.room||peerContext.visible!==visible){\n   discardPeers();peerContext={scope,room:sample.room,visible};\n  }\n  return peerContext;\n }\n let acknowledged=null;"
  ],
  [
    "  clearFresh();diagnostic(reason);\n  if(!active&&!pending)return;\n  sequence++;active=false;peers.clear();signals=[];legal=[];legalStage=undefined;notifyCourt(false);",
    "  clearFresh();diagnostic(reason);discardPeers();peerContext=null;\n  if(!active&&!pending)return;\n  sequence++;active=false;signals=[];legal=[];legalStage=undefined;notifyCourt(false);"
  ],
  [
    "  const sample=position(),sent=performance.now(),scope=currentScope();\n  if(!sameFooting(sample))acknowledged=null;",
    "  const sample=position(),sent=performance.now(),scope=currentScope();\n  observePeerContext(sample,scope);const frameEpoch=peerEpoch;\n  if(!sameFooting(sample))acknowledged=null;"
  ],
  [
    "if(ticket!==sequence||document.hidden||currentScope()!==scope){clearFresh();diagnostic('stale');return false;}",
    "if(ticket!==sequence||document.hidden||currentScope()!==scope){observePeerContext();clearFresh();diagnostic('stale');return false;}"
  ],
  [
    "   active=!result.paused;alias=result.alias||'';\n   lastWalkingVehicle=!!sample.vehicle;",
    "   const nextAlias=result.alias||'';\n   const changedAlias=alias!==nextAlias;\n   active=!result.paused;alias=nextAlias;\n   lastWalkingVehicle=!!sample.vehicle;"
  ],
  [
    "   const now=performance.now(),seen=new Set();\n   for(const p of result.nearby){",
    "   const currentPeerContext=observePeerContext();\n   const freshPeers=active&&!!alias&&currentPeerContext.visible&&currentPeerContext.scope===scope&&\n    currentPeerContext.room===sample.room&&frameEpoch===peerEpoch;\n   if(changedAlias||!freshPeers)discardPeers();\n   const now=performance.now(),seen=new Set();\n   for(const p of freshPeers?result.nearby:[]){"
  ],
  [
    "  nearby(){\n   const now=performance.now(),{room}=position();\n   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{",
    "  nearby(){\n   const {room,visible}=observePeerContext();\n   if(!visible||!active||!alias)return [];\n   const now=performance.now();\n   return [...peers.values()].filter(p=>p.room===room&&now-p.last<7000).map(p=>{"
  ]
];
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('anchor '+a.slice(0,90));return s.replace(a,b)};
const patch=s=>steps.reduce((t,[a,b])=>replace(t,a,b),s);
const tag=(s,n)=>{const m=[...s.matchAll(new RegExp(n.replace('.','\\.')+'\\?v=[^"\\x27]+','g'))];if(m.length!==1||m[0][0].includes('-xlrt-http-scope-v1'))throw Error('cache tag '+n);return replace(s,m[0][0],m[0][0]+'-xlrt-http-scope-v1')};
const online=await unpack(slots.get('/city2d-online.js')),city=await unpack(slots.get('/city2d.js')),shell=await unpack(slots.get('/open-world.html'));
if(await sha(online)!=='dcedc7dae1c338cc232a9dfea7fec91757dfa7889a34d0e2a28e3e851bdf33f9')throw Error('wrong online source');
const sources=[['/city2d-online.js',online,patch(online)],['/city2d.js',city,tag(city,'city2d-online.js')],['/open-world.html',shell,tag(shell,'city2d.js')]];
let m=main.code;const changed={},reverse=[];
for(const [n,before,after] of sources){const oldGzip=slots.get(n),newGzip=await pack(after);m=replace(m,'"'+n+'":"'+oldGzip+'"','"'+n+'":"'+newGzip+'"');reverse.unshift([n,newGzip,oldGzip]);changed[n]={before:await sha(before),after:await sha(after),oldGzipSha:await sha(oldGzip),newGzipSha:await sha(newGzip)}}
let inv=m;for(const [n,gz,old] of reverse)inv=replace(inv,'"'+n+'":"'+gz+'"','"'+n+'":"'+old+'"');
if(inv!==main.code)throw Error('inverse');
const after=slotsOf(m);
if(after.size!==267||[...slots].some(([n,g])=>!Object.hasOwn(changed,n)&&after.get(n)!==g))throw Error('unexpected asset');
const signed=[];for(const n of signedHousing66){const u=slots.get(n),v=after.get(n);if(!u||u!==v||await unpack(u)!==await unpack(v))throw Error('signed drift '+n);signed.push({path:n,gzipSha:await sha(u),rawSha:await sha(await unpack(u))})}
if(signed.length!==66||await sha(JSON.stringify(signed))!=='c3693064da84f3b7c31900edfeef13c7ebb32b09f526804fa0ee0092990b275f')throw Error('signed digest');
const version=(await cloudflare.request({method:'GET',path:path+'/versions/'+active.versions[0].version_id})).result;
const bindings=version.resources.bindings;
if(bindings.length!==76||bindings.some(b=>b.name?.includes('XLRT')||b.type?.includes('durable')))throw Error('transport binding changed; must reevaluate');
if(await sha(parts.find(q=>q.name==='world63-statistics-runtime.mjs').code)!=='a060b811519e60a64a9f0234a7c3b008503035c6a70fcd6c193458139c57f20a')throw Error('R851 economics not preserved');const modulesAfter=await Promise.all(parts.map(async q=>({name:q.name,sha:await sha(q===main?m:q.code)})));
return {release:'R851',active:active.versions[0].version_id,deployment:active.id,parent:await sha(main.code),candidateMain:await sha(m),modules:43,unchangedModules:42,assets:267,unchangedAssets:264,changedAssets:changed,moduleCandidates:modulesAfter,signed66:{count:66,digest:await sha(JSON.stringify(signed)),rawAndGzipIdentical:true},owner:{name:'world63-address-inventory-control.mjs',sha:modulesBefore.find(q=>q.name==='world63-address-inventory-control.mjs').sha},bindings:{count:76,areaBinding:false},inverseExact:true,transport:'legacy-http-only',officialBrowser:false,productionWrites:0}
}