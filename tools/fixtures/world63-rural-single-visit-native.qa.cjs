// Native exact public-map regression for #1099, no browser or production users.
// Input JSON: mapData/extras gzip pins + parent/new layout and visit sources.
const vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runSingleRural(data){
 const raw={},pairs=[];
 for(const [name,v]of Object.entries(data.bundle.mapData)){
  const source=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(source),v.sha,name);
  raw[name]=source;pairs.push([name,v.sha]);
 }
 pairs.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 assert.equal(pairs.length,66);assert.equal(sha(JSON.stringify(['world63-static-map-v1',pairs])),'39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c');
 for(const [name,v]of Object.entries(data.bundle.extras)){
  const source=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(source),v.sha,name);raw[name]=source
 }
 assert.equal(sha(data.oldLayout),data.pin.layout);assert.equal(sha(data.oldVisit),data.pin.visit);
 assert.ok(data.layout.startsWith(data.oldLayout),'original two-storey layout bytes preserved');
 raw['/city2d-rural-visit-layout.js']=data.layout;raw['/city2d-rural-visit.js']=data.visit;
 raw['/old-rural-visit-layout.js']=data.oldLayout;
 const context=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log(){},warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Blob});
 const cache=new Map();
 function mod(path){if(cache.has(path))return cache.get(path);const name=new URL(path).pathname;assert.ok(raw[name],'missing actual public map '+name);const m=new vm.SourceTextModule(raw[name],{context,identifier:path,initializeImportMeta(meta){meta.url=path}});cache.set(path,m);return m}
 const link=(spec,parent)=>mod(new URL(spec,parent.identifier).href);
 async function ns(path){const m=mod('https://xile.invalid'+path);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m.namespace}
 const roam=await ns('/city2d-roam.js'),region=await ns('/city2d-region.js'),geometry=await ns('/city2d-geometry.js'),streets=await ns('/city2d-streets.js'),v=await ns('/city2d-rural-visit.js'),layout=await ns('/city2d-rural-visit-layout.js'),oldLayout=await ns('/old-rural-visit-layout.js');
 const eq=(x,y,n)=>assert.equal(JSON.stringify(x),JSON.stringify(y),n);
 for(const floor of [1,2]){
  const old=oldLayout.spaciousRuralVisitLayout(floor),current=layout.ruralVisitLayout('spacious',floor,6);
  eq(current,old,'existing two-storey geometry unchanged');
  assert.equal(current,layout.spaciousRuralVisitLayout(floor));
  for(let x=160;x<=680;x+=10)for(let y=70;y<=530;y+=10)assert.equal(current.canWalk(x,y),old.canWalk(x,y));
 }
 const makeMap=()=>roam.expand(region.region(region.simulate(0)),0,()=>{});
 const map=makeMap(),cold=makeMap();
 const walk=(m,x,y)=>!geometry.blocker('street',x,y,m,true)&&streets.pedestrianRoadPlace(m.at(x,y),x,y)===null;
 const doc={createElement(){return {getContext:()=>({fillRect(){},fillText(){}})}}};
 const bfs=(view,plan)=>{const q=[plan.entry],seen=new Set([plan.entry.join(',')]);for(const [x,y]of q)for(const [dx,dy]of [[10,0],[-10,0],[0,10],[0,-10]]){const p=[x+dx,y+dy],key=p.join(',');if(!seen.has(key)&&view.canWalk(...p)&&view.canWalk(x+dx/2,y+dy/2)){q.push(p);seen.add(key)}}return seen};
 const specs=[
 ['road-203880457#101','spacious',6,2,11,[10399916,1761388]],
 ['road-597308753#101','spacious',6,2,11,[12530156,5161228]],
 ['road-128954805#101','family',4,1,6,[5240636,1114108]],
 ['road-1433848788#101','compact',1,1,6,[4986364,12390588]],
 ['road-1433848789#101','compact',2,1,6,[4986956,12390588]]
 ];
 const receipts=[],details=[],views=[];let singleRooms=0,singleBeds=0,singleWalkStops=0,restores=0,invalid=0,wallChecks=0;
 for(const [home,profile,beds,storeys,roomCount,door]of specs){
  const tile=map.at(...door),building=home.slice(0,-4),lot=map.venues.get(building);
  assert.ok(tile&&lot&&tile.lots.some(v=>v===lot),home+' actual public lot');
  const receipt=tile.ruralHousingCandidate?.receipts?.find(r=>r.home===home);assert.ok(receipt,home+' actual public receipt');
  eq(receipt.doorPoint,door);
  assert.equal(lot.ruralHousingProfile,profile);assert.equal(lot.residentialRegistrationPending,true);
  assert.equal(receipt.actualBedPlaces,beds);assert.equal(lot.levels,storeys);
  const landing=receipt.landing;
  receipts.push({home,name:receipt.name,district:receipt.district,source:receipt.settlement??tile.ruralFeeder.source,door,landing,beds,storeys,grossAreaM2:receipt.grossAreaM2,profile});
  const d=v.readRuralVisitResidence(map,home);assert.ok(d,home+' exact visitor eligibility');
  eq(d.entrance,{door,approach:landing});assert.equal(d.physicalOnly,true);
  assert.equal(d.floors.length,storeys);assert.equal(d.bedPlaces,beds);assert.equal(d.grossAreaM2,receipt.grossAreaM2);
  assert.equal(d.floors.reduce((s,f)=>s+f.rooms.length,0),roomCount);
  assert.equal(v.ruralVisitDoor(map,home,landing,(x,y)=>walk(map,x,y)).lot,lot);
  for(let floor=1;floor<=storeys;floor++){
   const plan=layout.ruralVisitLayout(profile,floor,beds),view=v.makeRuralVisitView(lot,floor,doc);
   assert.ok(plan&&view,home+' layout');
   if(storeys===1){singleRooms+=plan.zones.length;singleBeds+=view.sleepingCapacity;assert.equal(plan.stairId,undefined);assert.equal(v.makeRuralVisitView(lot,2,doc),null);}
   const seen=bfs(view,plan);
   for(const stop of [...plan.zones,...plan.fixtures]){
    assert.ok(seen.has(stop.point.join(',')),home+' '+stop.id);
    const id=stop.id===plan.stairId?stop.id:plan.zones.includes(stop)?'rural-room-'+stop.id:'rural-fixture-'+stop.id;
    assert.equal(view.near(...stop.point),id,home+' '+id);
    if(storeys===1)singleWalkStops++;
   }
   for(const [x,y,w,h]of [...plan.walls,...plan.fixtures.map(f=>f.bounds)]){assert.equal(plan.canWalk(x+w/2,y+h/2),false);wallChecks++}
   const roomRows=d.floors[floor-1].rooms;
   assert.ok(Math.abs(roomRows.reduce((s,r)=>s+r.grossAreaM2,0)-d.floors[floor-1].grossAreaM2)<1e-8);
   assert.equal(roomRows.reduce((s,r)=>s+r.bedPlaces,0),d.floors[floor-1].bedPlaces);
   const focus=plan.zones.find(z=>z.kind==='kitchen'||z.kind==='balcony')?.point??plan.entry;
   const pose=v.ruralVisitPose(home,floor,focus,landing),restored=v.restoreRuralVisit(cold,pose,(x,y)=>walk(cold,x,y));assert.ok(restored);
   eq(restored.feet,focus);eq(restored.streetFoot,landing);assert.equal(restored.floor,floor);restores++;
   const bad={...pose,floor:storeys+1};assert.equal(v.restoreRuralVisit(cold,bad,(x,y)=>walk(cold,x,y)),null);
   eq(v.ruralVisitReturnFoot(cold,bad,(x,y)=>walk(cold,x,y)),landing);invalid++;
   if(floor===1)views.push({home,view});
  }
  details.push(d);
 }
 for(const a of receipts)for(const b of receipts)if(a.home!==b.home){
  assert.equal(v.ruralVisitDoor(map,a.home,b.landing,(x,y)=>walk(map,x,y)),null,'no other home door');
  const pose=v.ruralVisitPose(a.home,1,[420,490],b.landing);assert.equal(v.restoreRuralVisit(cold,pose,(x,y)=>walk(cold,x,y)),null);
 }
 for(const r of receipts){
  assert.equal(v.ruralVisitDoor(map,r.home,r.landing,()=>false),null);
  const pose=v.ruralVisitPose(r.home,2,[420,490],r.landing);
  assert.equal(v.ruralVisitReturnFoot(map,pose,()=>false),null);
 }
 const tv='rural-fixture-tv';
 for(const {view}of views){const p=view.stops[tv].slice(0,2);assert.equal(view.use(tv,...p),'电视已打开')}
 assert.equal(views[2].view.use(tv,...views[2].view.stops[tv].slice(0,2)),'电视已关闭');
 assert.equal(views[3].view.use(tv,...views[3].view.stops[tv].slice(0,2)),'电视已关闭');
 assert.equal(singleRooms,18);assert.equal(singleBeds,7);
 const city=zlib.gunzipSync(Buffer.from(data.cityGzip,'base64')).toString(),shell=zlib.gunzipSync(Buffer.from(data.shellGzip,'base64')).toString();
 assert.equal(sha(city),data.pin.cityCandidate);assert.equal(sha(shell),data.pin.shellCandidate);
 assert.equal(sha(data.layout),data.pin.layoutCandidate);assert.equal(sha(data.visit),data.pin.visitCandidate);
 new vm.SourceTextModule(city,{context,identifier:'https://xile.invalid/city2d.js'}); // full candidate syntax only
 assert.ok(city.includes("./city2d-rural-visit.js?v=rural-visit-scoped-r797-v1-single-visit-v1"));
 assert.ok(/\/world63-assets\/city2d\.js\?v=[^"]+-single-visit-v1"/.test(shell));
 const start=city.indexOf('function verifiedRuralVisitDestinations('),end=city.indexOf('function verifiedExpansionDestinations(',start);
 assert.ok(start>=0&&end>start);const finder=vm.runInContext('('+city.slice(start,end)+')',context);
 const nation=await ns('/city2d-nation-data.js'),cities=await ns('/city2d-cities.js'),search=await ns('/city2d-destination-search.js');
 let loads=0,walkOK=true,activeMap=map;
 const entries=finder({owner:true,national:true,seats:nation.seats,cityNames:cities.cityNames,getMap:()=>{loads++;return activeMap},walkable:(x,y)=>walkOK&&walk(activeMap,x,y),readDoor:v.ruralVisitDoor});
 assert.equal(entries.length,5);assert.equal(loads,0);assert.equal(new Set(entries.map(r=>r.key)).size,5);
 for(const q of receipts){
  const r=entries.find(x=>x.key==='physical-rural-visit:'+q.home);assert.ok(r);eq(r.near,q.landing);assert.equal(nation.seats[r.city].id,q.source.split('/')[0]);
  if(q.storeys===1)assert.equal(r.name,q.name);
  assert.equal(search.searchDestinations(entries,r.name,[7900000,8350000])[0]?.key,r.key);
  eq(r.point(),q.landing);walkOK=false;assert.equal(r.point(),null);walkOK=true;
  activeMap={...map,at:(x,y)=>({...map.at(x,y),stops:{}})};assert.equal(r.point(),null);activeMap=map;
 }
 const matched=search.searchDestinations(entries,'青塬区新村12',[7900000,8350000]);
 assert.ok(matched.some(x=>x.key==='physical-rural-visit:road-1433848788#101')&&matched.some(x=>x.key==='physical-rural-visit:road-1433848789#101'));
 return {finderExactFive:true,fullCityESMParse:true,shortSearchDistinctTwo:true,finderBlockedMissingRejects:10,static66:true,loadedModules:cache.size,physicalHomes:receipts,singleRooms,singleBeds,singleWalkStops,restores,invalid,wallChecks,wrongDoorPairs:20,formalReads:0,formalWrites:0,oldTwoLayoutExact:true,drawing:'stub canvas methods, actual map and input geometry; not browser'}
}
module.exports={runSingleRural};

if(require.main===module){let text='';process.stdin.setEncoding('utf8');process.stdin.on('data',c=>text+=c);process.stdin.on('end',()=>runSingleRural(JSON.parse(text)).then(x=>console.log(JSON.stringify(x)),e=>{console.error(e.stack);process.exitCode=1}));}
