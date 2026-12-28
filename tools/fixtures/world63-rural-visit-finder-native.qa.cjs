// R804 / subsequent cache-only exact public map + Finder integration test.
// Input via stdin: independently verified current static gzip assets, current
// search/visit UI modules, current city/shell, and exact candidate pins.
// No production identities, position, registrations, passes or travel writes.
const vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runRuralVisitFinder(input,composer){
 const raw={},pairs=Object.entries(input.mapData).map(([n,v])=>[n,v.sha]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 assert.equal(pairs.length,66);assert.equal(sha(JSON.stringify(['world63-static-map-v1',pairs])),'39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c');
 for(const [n,v]of Object.entries({...input.mapData,...input.extras})){const code=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(code),v.sha,n);raw[n]=code}
 assert.equal(sha(input.city),input.pin.citySha);assert.equal(sha(input.shell),input.pin.shellSha);
 assert.equal(raw['/city2d-rural-visit.js']!==undefined,true);assert.equal(sha(raw['/city2d-rural-visit.js']),input.pin.visitSha);
 const patched=composer.patchRuralVisitFinder(input.city,input.shell);
 assert.equal(sha(patched.city),input.afterCity);assert.equal(sha(patched.shell),input.afterShell);
 assert.ok(input.city.includes('for(const entry of verifiedExpansionDestinations')&&!input.city.includes('verifiedRuralVisitDestinations'));
 assert.ok(patched.city.includes('function laterRailVisualPose')&&patched.city.includes('ruralVisitAllowed'));
 const ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log(){},warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Blob});
 const cache=new Map();
 function mod(path){if(cache.has(path))return cache.get(path);const n=new URL(path).pathname;assert.ok(raw[n],'missing current public map module '+n);const m=new vm.SourceTextModule(raw[n],{context:ctx,identifier:path,initializeImportMeta(meta){meta.url=path}});cache.set(path,m);return m}
 const link=(spec,parent)=>mod(new URL(spec,parent.identifier).href);
 async function ns(n){const m=mod('https://xile.invalid'+n);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m.namespace;}
 const roam=await ns('/city2d-roam.js'),region=await ns('/city2d-region.js'),geometry=await ns('/city2d-geometry.js'),streets=await ns('/city2d-streets.js'),nation=await ns('/city2d-nation-data.js'),cities=await ns('/city2d-cities.js'),search=await ns('/city2d-destination-search.js'),visit=await ns('/city2d-rural-visit.js');
 const world=roam.expand(region.region(region.simulate(0)),0,()=>{});
 let activeMap=world,walkOk=true,materialized=0;
 const walkable=(u,v)=>walkOk&&!geometry.blocker('street',u,v,activeMap,true)&&streets.pedestrianRoadPlace(activeMap.at(u,v),u,v)===null;
 const args={owner:true,national:true,seats:nation.seats,cityNames:cities.cityNames,getMap:()=>{materialized++;return activeMap},walkable,readDoor:visit.ruralVisitDoor};
 const rows=composer.verifiedRuralVisitDestinations(args);
 assert.equal(materialized,0,'catalogue does not load far terrain or move');
 assert.equal(rows.length,2);assert.equal(new Set(rows.map(x=>x.key)).size,2);assert.equal(composer.verifiedRuralVisitDestinations({...args,national:false}).length,0);assert.equal(composer.verifiedRuralVisitDestinations({...args,owner:false}).length,0);
 const orig=[7900000,8350000],expect=[['潮市区新村31','YD-CG-02','road-203880457#101',[10399916,1761412]],['辰湾区新村9','YD-BC-02','road-597308753#101',[12530156,5161252]]];
 const eq=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b));
 // Exercise actual search function with actual city labels; exact public
 // addresses are indexed before any local nearby survey loads the district.
 for(const [name,cityId,home,foot]of expect){
  const row=rows.find(r=>r.name===name);assert.ok(row);assert.equal(nation.seats[row.city].id,cityId);
  const match=search.searchDestinations(rows,name,orig);assert.equal(match[0]?.key,row.key);eq(row.near,foot);
  const alias=search.searchDestinations(rows,cities.cityNames[row.city]+name,orig);assert.equal(alias[0]?.key,row.key);
  const site=visit.readRuralVisitResidence(world,home);assert.ok(site?.physicalOnly);assert.equal(site.bedPlaces,6);assert.equal(site.floors.length,2);
  eq(site.entrance.approach,foot);eq(row.point(),foot);
  walkOk=false;assert.equal(row.point(),null);walkOk=true;
  activeMap={...world,at:(x,y)=>{const tile=world.at(x,y);return {...tile,stops:{}}}};assert.equal(row.point(),null);activeMap=world;
  eq(row.point(),foot);
 }
 // Execute actual current candidate exact Finder access code, not a rewritten
 // copy. Approximate fallback must not run for a protected physical landing.
 const start=patched.city.indexOf('function resolveMapAccess('),end=patched.city.indexOf('function openCivicRoute(',start);
 const access=new Function('env',`with(env){${patched.city.slice(start,end)};return finderEntrance}`)({world,walkable,resolveSafeDestination:search.resolveSafeDestination,publicAreaGround:()=>{throw Error('approximate fallback must not be invoked')}});
 for(const row of rows){const point=access(row);assert.ok(point);eq(point.point,row.near);walkOk=false;assert.equal(access(row),null);walkOk=true}
 // Actual select body: deferral reuses current visible row/key, never starts
 // before terrain is ready or after dialog/selection changed, and never moves
 // the character simply by indexing. This mock is about controller handoff,
 // not a claim of a successful cross-city trip.
 const selStart=patched.city.indexOf(' const select=entry=>{'),selEnd=patched.city.indexOf(' let shownMatches=',selStart);
 const selectCode=patched.city.slice(selStart,selEnd);
 assert.ok(selectCode.includes('entry.ruralVisitPhysical'));
 let queued=null,ready=false,open=true,inside=false,freeway=false,calls=[],failCount={textContent:''},matched=rows.slice();
 const choose=new Function('env',`with(env){${selectCode};return select}`)({
  blockIndoorFinderRoute:()=>inside,deferRuralRoute:(n,u,v,fn)=>{if(ready)return false;queued=fn;return true},
  $:id=>id==='travel'?{get open(){return open},close(){open=false}}:{get checked(){return freeway}},
  get matched(){return matched},selectLegacyDistrict:()=>assert.fail('legacy changed'),finderEntrance:access,count:failCount,
  unreachableDestinationCaption:search.unreachableDestinationCaption,nearestSeat:()=>0,x:orig[0],y:orig[1],
  selectFormalDestination:(name,point)=>calls.push({kind:'normal-plan',name,point}),
  beginRoad:(city,resolve)=>calls.push({kind:'existing-road-plan',city,point:resolve()?.point})
 });
 choose(rows[0]);assert.equal(calls.length,0);assert.ok(queued);
 open=false;ready=true;queued();assert.equal(calls.length,0,'closed finder cannot start route');
 open=true;ready=false;choose(rows[0]);ready=true;matched=[rows[1]];queued();assert.equal(calls.length,0,'stale row cannot start');
 matched=rows;ready=false;choose(rows[0]);ready=true;queued();assert.equal(calls.length,1);eq(calls[0],{kind:'normal-plan',name:rows[0].name,point:rows[0].near});
 calls=[];inside=true;choose(rows[0]);assert.equal(calls.length,0,'indoor read-only');inside=false;
 walkOk=false;choose(rows[1]);assert.equal(calls.length,0);assert.ok(failCount.textContent,'blocked route reports failure');walkOk=true;
 freeway=true;open=true;choose(rows[1]);assert.equal(calls.length,1);eq(calls[0],{kind:'existing-road-plan',city:rows[1].city,point:rows[1].near});
 return {actualStaticAssets:66,loadedNativeModules:cache.size,actualPublicHomes:2,actualCurrentSearchExact:2,cityAliases:2,checkedRuralEntrances:2,blockedOrMissingDoorRejected:4,strictNoApproximation:true,ordinaryPlannerHandoff:1,motorwayPlannerHandoff:1,staleClosedIndoorCallbacksRejected:3,failedPointCaption:true,travelExecuted:0,formalReads:0,formalWrites:0};
}
module.exports={runRuralVisitFinder};
if(require.main===module){let s='';process.stdin.setEncoding('utf8');process.stdin.on('data',x=>s+=x);process.stdin.on('end',async()=>{try{const d=JSON.parse(s),c=await import('../world63-rural-visit-finder-packed.mjs');console.log(JSON.stringify(await runRuralVisitFinder(d,c)))}catch(e){console.error(e.message);process.exitCode=1}})}
