// Native isolated test of current public packed map dependencies; supply
// {"mapData":{path:{gzip,sha}},...} as JSON. No website or private state.
const vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runRuralMap(data,composer,proof){
 const raw={};
 const pairs=[];
 for(const [name,v]of Object.entries(data.mapData)){const body=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(body),v.sha,name);raw[name]=body;pairs.push([name,v.sha]);}
 pairs.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 assert.equal(pairs.length,66);
 assert.equal(sha(JSON.stringify(['world63-static-map-v1',pairs])),'39c81bb241a8f8b56fddb70d152ba66f514e33b3cb52af97ab1c8e064ff1297c');
 const {layout,visit}=composer.ruralVisitModules();
 raw['/city2d-rural-visit-layout.js']=layout;raw['/city2d-rural-visit.js']=visit;
 const ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log(){},warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Blob});
 const cache=new Map();
 function mod(path){if(cache.has(path))return cache.get(path);const name=new URL(path).pathname;assert.ok(raw[name],'actual map module missing '+name);const m=new vm.SourceTextModule(raw[name],{context:ctx,identifier:path,initializeImportMeta(meta){meta.url=path}});cache.set(path,m);return m}
 const link=(spec,parent)=>mod(new URL(spec,parent.identifier).href);
 async function namespace(path){const m=mod('https://xile.invalid'+path);if(m.status==='unlinked')await m.link(link);if(m.status==='linked')await m.evaluate();return m.namespace;}
 const roam=await namespace('/city2d-roam.js'),region=await namespace('/city2d-region.js'),geometry=await namespace('/city2d-geometry.js'),streets=await namespace('/city2d-streets.js'),v=await namespace('/city2d-rural-visit.js'),layouts=await namespace('/city2d-rural-visit-layout.js');
 const makeMap=()=>roam.expand(region.region(region.simulate(0)),0,()=>{});
 const map=makeMap(),cold=makeMap();
 const eq=(a,b,n)=>assert.equal(JSON.stringify(a),JSON.stringify(b),n);
 const doc={createElement(){return {getContext:()=>({fillRect(){},fillText(){}})}}};
 const walk=(m,x,y)=>!geometry.blocker('street',x,y,m,true)&&streets.pedestrianRoadPlace(m.at(x,y),x,y)===null;
 const bfs=(view,plan)=>{const q=[plan.entry],seen=new Set([plan.entry.join(',')]);for(const [x,y]of q)for(const [dx,dy]of [[10,0],[-10,0],[0,10],[0,-10]]){const p=[x+dx,y+dy],key=p.join(',');if(!seen.has(key)&&view.canWalk(...p)&&view.canWalk(x+dx/2,y+dy/2)){q.push(p);seen.add(key)}}return seen};
 let checked=0,roomPoints=0,fixturePoints=0,walkStops=0,stairChecks=0,restoreChecks=0,exitChecks=0,privateSwitches=0;
 const cases=proof.actualCurrentPublicFeederReceipts;
 for(const f of cases){
  const [building,door,landing,polygon,profile,gross,rooms,beds,storeys]=f.receipt,home=building+'#101';
  const clean=map.at(...door);assert.equal(clean?.ruralFeeder?.source,f.spec.source,'published physical settlement');
  const lot=map.venues.get(building);assert.ok(lot&&clean.lots.some(l=>l===lot),'same actual public lot');
  assert.equal(lot.residentialRegistrationPending,true);
  const details=v.readRuralVisitResidence(map,home);assert.ok(details,'existing actual public home must resolve');eq(details.entrance,{door,approach:landing},'exact real door');assert.equal(details.bedPlaces,beds);assert.equal(details.grossAreaM2,gross);assert.equal(details.physicalOnly,true);assert.equal(details.floors.length,storeys);
  const entry=v.ruralVisitDoor(map,home,landing,(x,y)=>walk(map,x,y));assert.ok(entry,'actual connected safe landing');
  for(const floor of [1,2]){
   const view=v.makeRuralVisitView(entry.lot,floor,doc),plan=layouts.spaciousRuralVisitLayout(floor);assert.ok(view);
   const seen=bfs(view,plan);for(const stop of [...plan.zones,...plan.fixtures]){assert.ok(seen.has(stop.point.join(',')),stop.id);const id=stop.id===plan.stairId?stop.id:plan.zones.includes(stop)?'rural-room-'+stop.id:'rural-fixture-'+stop.id;assert.equal(view.near(...stop.point),id,id);walkStops++;if(plan.zones.includes(stop))roomPoints++;else fixturePoints++}
   const stair=view.stops[plan.stairId];assert.ok(stair);assert.equal(view.near(...stair.slice(0,2)),plan.stairId);stairChecks++;
   const focus=floor===2?plan.zones.find(z=>z.kind==='balcony').point:plan.entry;
   const pose=v.ruralVisitPose(home,floor,focus,landing),restored=v.restoreRuralVisit(cold,pose,(x,y)=>walk(cold,x,y));assert.ok(restored);eq(restored.feet,focus,'cold map same interior point');assert.equal(restored.floor,floor);eq(restored.streetFoot,landing,'continued original exterior foot');restoreChecks++;
   const invalid={...pose,floor:99};assert.equal(v.restoreRuralVisit(cold,invalid,(x,y)=>walk(cold,x,y)),null);eq(v.ruralVisitReturnFoot(cold,invalid,(x,y)=>walk(cold,x,y)),landing,'invalid floor falls conservatively to own real landing');exitChecks++;
   const other=cases.find(q=>q.receipt[0]!==building).receipt[2];assert.equal(v.ruralVisitReturnFoot(cold,{...pose,streetX:other[0],streetY:other[1]},(x,y)=>walk(cold,x,y)),null,'foreign landing rejected');
   if(floor===1){assert.equal(view.near(...view.entry),'exit');const tv=view.stops['rural-fixture-tv'].slice(0,2);assert.equal(view.use('rural-fixture-tv',...tv),'电视已打开');const another=v.makeRuralVisitView(entry.lot,floor,doc);assert.equal(another.use('rural-fixture-tv',...tv),'电视已打开');assert.equal(view.use('rural-fixture-tv',...tv),'电视已关闭');privateSwitches++}
  }checked++;
 }
 assert.deepEqual([checked,roomPoints,fixturePoints,walkStops,stairChecks,restoreChecks,exitChecks,privateSwitches],[2,22,38,60,4,4,4,2]);
 return {actualStaticAssets:66,loadedNativeModules:cache.size,homes:checked,physicalOnly:true,roomPoints,fixturePoints,walkStops,stairChecks,restoreChecks,exitChecks,privateSwitches,formalReads:0,formalWrites:0,drawing:'canvas method stub; geometry/ESM map and interactions actual; not Chromium'};
}
module.exports={runRuralMap};
if(require.main===module){let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',s=>input+=s);process.stdin.on('end',async()=>{try{const p=JSON.parse(input);const composer=await import('../world63-rural-visit-scoped-packed.mjs');const proof=require('./world63-rural-visit-r797-proof.json');console.log(JSON.stringify(await runRuralMap(p,composer,proof)))}catch(e){console.error(e.message);process.exitCode=1}})}
