// Source-only static original archive replay. Does not start a game, create a
// replacement map, acquire land/identity rights, or run any formal service.
// Usage: node --experimental-vm-modules review/audit-original-healthcare-catalogue.mjs ARCHIVE_ROOT R1263_ENTRY R1263_WORKER
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import z from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const [archive,entryPath,workerPath]=process.argv.slice(2);
assert.ok(archive&&entryPath&&workerPath,'supply exact original archive and immutable R1263 source owners');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),raw=(p,h)=>{const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b},
 norm=s=>s.replace(/(from\s+['"][^'"]+)\?v=[^'"]+/g,'$1'),cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i,a);return s.slice(i,j)},unexport=s=>s.replace(/^export (?=function\b)/gm,'');
const evidenceURL=new URL('./evidence/original-healthcare-catalogue-provenance-v1/manifest.json',import.meta.url),
 evidence=JSON.parse(fs.readFileSync(evidenceURL,'utf8'));
assert.equal(evidence.canonicalRowsSHA,'41c0d7b2b6d7e69c7a53f761c057634289f373aabf370a53b0692b87e7f43de8');
const root=path.join(archive,'development/map-versioning/rebuild/rail-map'),
 manifest=JSON.parse(raw(path.join(root,'manifest.json'),'306a19c71791438119c08d496c866bd3bdf143c1320e52a7f1f57f9b2feeaa27'));
assert.equal(manifest.districts.length,296);let bytes=0;const signed=[],seen=new Set(),physical={};
for(const ref of manifest.districts){
 const buffer=raw(path.join(root,'districts',ref.id+'.json'),ref.digest);assert.equal(buffer.length,ref.bytes);bytes+=buffer.length;
 const district=JSON.parse(buffer);assert.equal(district.district,ref.id);const places=new Map();
 for(const p of district.places)for(const b of p.blocks)for(const code of [...b[5],...b[6]]){
  if(code<0){assert.ok(!places.has(-code-1));places.set(-code-1,p.id)}
  const s=district.specs[code<0?district.legacy[-code-1][1]:code];assert.ok(s);
  if(s.kind==='service'&&s.use==='healthcare'){const q=physical[s.type]??={legacy:0,added:0,designBeds:0,designVisits:0};q[code<0?'legacy':'added']++;
   if(s.capacity?.unit==='beds')q.designBeds+=s.capacity.amount;if(s.capacity?.unit==='visits-per-day')q.designVisits+=s.capacity.amount}
 }
 assert.equal(places.size,district.legacy.length);
 for(let i=0;i<district.legacy.length;i++){const [id,index,name,m]=district.legacy[i],s=district.specs[index];if(s.kind!=='service'||s.use!=='healthcare')continue;
  assert.ok(!seen.has(id));seen.add(id);signed.push({district:ref.id,id,name,ordinal:i,spec:s,currentSettlement:places.get(i),lotId:m.lotId??null,variant:m.variant??null,city:m.city??null,sector:m.sector??null,branch:m.branch??null,officeCode:m.officeCode??null});
 }
}
assert.equal(bytes,90074354);assert.equal(signed.length,1515);assert.deepEqual(physical,evidence.originalPhysicalDesignTotals);
const pack=new Map();
for(const text of [raw(workerPath,'d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'),raw(entryPath,'966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d')])for(const m of text.toString('utf8').matchAll(/"\/([^"]+\.(?:js|mjs))":"([A-Za-z0-9+/=]+)"/g))pack.set(m[1],z.gunzipSync(Buffer.from(m[2],'base64')).toString());
const pins={
  "city2d-roam.js": "ff0027e84b524557bc4e007293dca66b7b7e2407957604ff280bbf151f9aa139",
  "city2d-region.js": "675a93f5bf0fa0645d7d659301f29ba02ff0bf3e1470baff5b6cfec4c39d7f23",
  "city2d-atlas.js": "32595e8d29ad41687dae8e6953a7f3bdaf665d2d609b9f4216bb9330cf35e185",
  "city2d-grid.js": "0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb",
  "city-lab-engine.mjs": "c5168ab5374ee9225e82d495c8d3ea29d14b79843932c05414fe95868116e550",
  "city2d-district-infill-polygons.js": "8f66577ef14ac8d5dabc74bf9bfef83b994c3d23eedcc4c6df6636e4ce789b41",
  "city2d-district-infill.js": "8e069f14f6372ec2576d4b627dbe2652268e3a8b9dfea0128a9c0c4f708a000a",
  "city2d-district-infill-manifest.js": "89f894d47a2d7e0dbf34cfed682c2f97103151c29e0488537853bdb7e8829a08",
  "city2d-district-infill-geography.js": "73d9a530c2a7c3ce957fd1c41290c028c16e2a20f443d702e566de3cbfcb1aea",
  "city2d-cities.js": "760e59c2559e6a53ecddb1bd4b7931431ed3fb1464e797565277bd4f4e3c8f12",
  "city2d-nation-data.js": "f03f315e689ac55a465bfed49b6f756333d48d391833a642e3583d81fc3f2604",
  "city2d-nation.js": "03f037c68ebd2514fedfe00bc8e33dea21cb8ef8ae44fd8b794a4b99ff1f7b10",
  "city2d-employment.js": "0b72aac75c54cc8cac70b6ec3abac8be9c1450561d7b28bb22020b4069d475a7",
  "city2d-jobs.js": "c5f938428e55eae71823fd3ebf9421aad6f792684da49555fff121f9766aae15",
  "city2d-service.js": "8a83d7317ff3a4ac11b0df9b233443a7f9089981e83b900138fd918457730466",
  "city2d-institutions.js": "067e666e35ef2ef31fb7edd1bc99f1c3212ba14650bb8e44b2f8b6490c76a575",
  "city2d-schools.js": "bc6fb3dc4fbb3fa96e8301904cf5d1da4b330ff9b4546a137ba32483161099fb",
  "city2d-enterprise.js": "211491df1c22ef3aa51fedea81ca07ada1b2fbe6bb57594598c793ffd9605fde"
};
for(const[n,h]of Object.entries(pins)){const s=fs.readFileSync(path.join(archive,'site',n),'utf8');assert.equal(sha(norm(s)),h,n);pack.set(n,s)}
const ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},performance,console,TextEncoder,TextDecoder,URL,crypto:crypto.webcrypto,structuredClone,setTimeout,clearTimeout,atob,btoa});
const mods=new Map();function get(n){if(mods.has(n))return mods.get(n);const s=pack.get(n);assert.ok(s,n);const m=new vm.SourceTextModule(s,{context:ctx,identifier:n});mods.set(n,m);return m}
async function imp(n){const m=get(n);if(m.status==='unlinked')await m.link(s=>get(s.split('?')[0].replace(/^\.\//,'')));if(m.status==='linked')await m.evaluate();return m.namespace}
const {region,simulate}=await imp('city2d-region.js'),{expand}=await imp('city2d-roam.js'),{blockCoords,blockKey,streetRow,streetTop,pixelsPerKm}=await imp('city2d-grid.js'),{areaAt}=await imp('city2d-atlas.js'),{districtAtKm}=await imp('city2d-district-infill-geography.js');
// Same original source collector's deterministic census geometry constructor;
// only static original lot records are read, not an interactive runtime.
const world=expand(region(simulate(0)),0,()=>{}),ginkgo=new Map();
for(const t of world.tiles.values())for(const lot of t.lots??[])if(lot.plotId?.startsWith('plot-ginkgo-'))ginkgo.set(lot.plotId,{t,lot});
const districtAt=p=>districtAtKm([p[0]/pixelsPerKm,p[1]/pixelsPerKm]);
const bindings={};for(const [n,names]of Object.entries({'city2d-grid.js':['metre','national','pixelsPerKm','blockKey'],'city2d-atlas.js':['areaAt'],'city2d-nation-data.js':['seats'],'city2d-cities.js':['expansion'],'city2d-jobs.js':['address','towns','industries'],'city2d-service.js':['post'],'city2d-institutions.js':['landmarks'],'city2d-employment.js':['markets'],'city2d-schools.js':['schools'],'city2d-enterprise.js':['sunnyMallId','sunnyMallFloor']})){const m=await imp(n);for(const k of names)bindings[k==='landmarks'?'institutions':k]=m[k]}
const sourceRoot=path.join(archive,'development/map-versioning'),serviceOld=fs.readFileSync(path.join(sourceRoot,'rebuild/services.mjs'),'utf8'),serviceNew=fs.readFileSync(new URL('../services.mjs',import.meta.url),'utf8'),placementOld=fs.readFileSync(path.join(sourceRoot,'rebuild/placement.mjs'),'utf8'),placementNew=fs.readFileSync(new URL('../placement.mjs',import.meta.url),'utf8'),collectorOld=fs.readFileSync(path.join(sourceRoot,'rebuild/sources.mjs'),'utf8'),collectorNew=fs.readFileSync(new URL('../sources.mjs',import.meta.url),'utf8'),survey=fs.readFileSync(path.join(sourceRoot,'xl-map-02-d-survey.mjs'),'utf8');
assert.equal(sha(serviceNew),'d031b9cfb443ef02d805f7691ba8f35760d21ab95f628d5f1a881000b7358a0f');assert.equal(sha(placementNew),'277d4b4e3222109172eeb6d87968b502ec4dead3e13f78c94057136a737b58e6');assert.equal(sha(collectorNew),'ccbced54978f0f896f4c3e6b49e0f1a2d1fd920ade346b32e883aa267f88b0d4');assert.equal(sha(collectorOld),'6ab245f5f1afd128bf20ee435b76ccb51e03882c4dd9d8e9b40f4e541c98eda2');assert.equal(sha(survey),'bdf35ff5cef7a7a7057934b975306a900ea4948d0fdaf0e51090479c18a5e88f');
assert.equal(cut(serviceOld,'const programme =','const areaKeys'),cut(serviceNew,'const programme =','const areaKeys'),'public historical classifier unchanged');
assert.ok(!serviceNew.includes('bindServiceAllocation')&&!placementNew.includes('bindServiceAllocation'));
const fixed=unexport(cut(fs.readFileSync(path.join(sourceRoot,'xl-map-02-d-specialized-programmes.mjs'),'utf8'),'const schoolKeys','const logistics')),fallback=unexport(cut(fs.readFileSync(path.join(sourceRoot,'xl-map-02-d-programme.mjs'),'utf8'),'export function programmeFor','export function assessProgramme'));
const cb={};for(const[n,ns]of Object.entries({'city2d-grid.js':['blockCoords','blockKey','metre','national'],'city2d-region.js':['region','simulate','column','originY','row','width'],'city2d-roam.js':['expand'],'city2d-district-infill-geography.js':['districtAtKm'],'city2d-nation.js':['project'],'city2d-cities.js':['capitals'],'city2d-jobs.js':['frontage'],'city2d-schools.js':['schools'],'city2d-enterprise.js':['sunnyMallFloor']})){const m=await imp(n);for(const k of ns)cb[k]=m[k]}
const originalBuilding=cut(collectorOld,'const districtAt =','function* coreSources'),newBuilding=cut(collectorNew,'const districtAt =','function* coreSources');assert.equal(originalBuilding,newBuilding);
const collectorFunctions=unexport(cut(survey,'const finitePositive','// A proposal')+newBuilding+cut(collectorOld,'export function resolveProceduralSource','// Support both')+cut(collectorNew,'let healthcareCatalogueMap','// Support both'));
const col=Function(...Object.keys(cb),collectorFunctions+';return {building,verifyOriginalUnboundHealthcare}')(...Object.values(cb));
const order=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0,allocation=cut(serviceNew,'function assignServices','export function planServices')+'\nfunction allocatedServiceType(source,s){const land=true;'+cut(serviceNew,'const sourceForType=','const type=serviceType(sourceForType)')+'return serviceType(sourceForType)}',
 compile=(s,extra='')=>Function(...Object.keys(bindings),'verifyOriginalUnboundHealthcare','order',fixed+fallback+unexport(cut(s,'const programme =','const areaKeys'))+extra+';return {serviceType'+(extra?',assignServices,allocatedServiceType':'')+'}')(...Object.values(bindings),col.verifyOriginalUnboundHealthcare,order),old=compile(serviceOld),next=compile(serviceNew,allocation);
const assignOld=Function('order',cut(placementOld,'function assignServices','\nexport function planDistrict')+';return assignServices')(order);
let rows=[],changed=0,bound=0,negative=0,eligible=0,verified=0,sample;
for(const d of signed){
 const {id,name,lotId,variant,district}=d;let t,lot;
 if(id.startsWith('plot-ginkgo-')){const q=ginkgo.get(id);t=q?.t;lot=q?.lot}else{const c=blockCoords(Math.floor(lotId/4));assert.ok(c,id);t=world.at(c.i*840+420,streetTop(c.j)+220);const hits=t?.lots?.filter(l=>l.plotId===id);assert.equal(hits?.length,1,id);lot=hits[0]}
 assert.ok(t&&lot,id);const i=Math.floor(t.x/840),j=streetRow(t.y),slot=t.lots.indexOf(lot),marker=t.stops[id]?.slice(0,2),centre=[t.x+lot.u,t.y+lot.v-lot.footprint/2];
 assert.equal(lot.id,lotId,id);assert.equal(lot.variant,variant,id);assert.equal(lot.name,name,id);assert.equal(lot.use,'healthcare',id);assert.equal(lot.city??null,d.city,id);assert.equal(lot.sector??null,d.sector,id);assert.equal(lot.branch??null,d.branch,id);assert.equal(lot.officeCode??null,d.officeCode,id);assert.equal(districtAt(marker),district,id);assert.equal(districtAt(centre),district,id);
 const city=areaAt(i,j)?.city??null,key=blockKey(i,j);let n=Math.imul(key^(key>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);const trade=((n^(n>>>16))>>>0)%6,sourceSettlement=lot.districtSettlement??null;
 const exact=!sourceSettlement&&(id==='plot-ginkgo-'+String(lot.id+1).padStart(3,'0')||city>=3&&id==='road-'+lot.id&&lot.id===key*4+slot&&(slot===3||slot===0&&trade===5));if(exact)eligible++;
 const source=col.building(t,lot),target=d.currentSettlement;
 assert.equal(source.district,district,id);assert.equal(source.settlementId??null,sourceSettlement,id);
 if(sourceSettlement!==null){assert.equal(sourceSettlement,target,id);bound++}
 // This fixture replays the exact sealed original selected settlement, not
 // a new national land search. The entire old polygon selector is preserved.
 const land={shapes:new Map([[target,{distance2:()=>0}]])},places=[{id:target}],before=assignOld([source],land,places)[0],after=next.assignServices([source],land,places)[0];
 assert.deepEqual(after.allocated,before,id);assert.equal(after.source,source,id);
 const prior=old.serviceType(before),candidate=next.allocatedServiceType(after.source,after.allocated);
 assert.equal(prior,d.spec.type,id);assert.equal(candidate,exact&&prior==='clinic'?'hospital-outpatient-and-ward':prior,id);
 if(col.verifyOriginalUnboundHealthcare(source))verified++;
 if(candidate!==prior){
  changed++;sample??={source,d,target,prior,candidate};
  assert.equal(col.verifyOriginalUnboundHealthcare({...source}),true,id);
  for(const fake of [{...source,district:'wrong'},{...source,point:[source.point[0]+1,source.point[1]]},{...source,claimedProvenance:true},{...source,name:'fake'}]){
   assert.equal(col.verifyOriginalUnboundHealthcare(fake),false,id);assert.equal(next.allocatedServiceType(fake,{...fake,settlementId:target}),prior,id);negative++;
  }
  assert.equal(next.serviceType({...after.allocated}),prior,id);negative++;
  assert.equal(col.verifyOriginalUnboundHealthcare({...after.allocated}),false,id);negative++;
 }
 const category=/医院/.test(name??'')?'hospital-name':/诊所|卫生室|门诊部|卫生所/.test(name??'')?'clinic-name':'other-name';
 rows.push([district,id,d.ordinal,name,prior,target,d.spec.levels,d.spec.frontage,d.spec.depth,d.spec.grossM2,sourceSettlement,d.city,city,slot,lotId,variant,i,j,trade,d.sector,d.branch,d.officeCode,exact,candidate,category]);
}
assert.equal(changed,1159);assert.equal(bound,233);assert.equal(eligible,1160);assert.equal(negative,6954);assert.equal(verified,1219);
assert.equal(sha(JSON.stringify(rows)+'\n'),evidence.canonicalRowsSHA);
const durable=[];for(const p of evidence.parts){const bytes=fs.readFileSync(new URL('./evidence/original-healthcare-catalogue-provenance-v1/'+p.file,import.meta.url));assert.equal(bytes.length,p.bytes);assert.equal(sha(bytes),p.sha);const x=JSON.parse(bytes);assert.equal(x.rows.length,p.rows);durable.push(...x.rows)}assert.deepEqual(durable,rows);
const {source,d,target,prior,candidate}=sample,guard=cut(serviceNew,'const jobs=sectors.get(district.id);','const rows=settlements.map');
const fakeDistrict={id:source.district,cityId:'actual-city',settlementCount:1,jobs:0,population:1,schoolSeats:0,clinicVisitsDay:0};
const check=Function('sectors','national','metre','sum','count','district','settlements','services',guard+'return true;'),args=[new Map([[fakeDistrict.id,Array(12).fill(0)]]),true,24,(a,f)=>a.reduce((s,x)=>s+f(x),0),n=>Number.isSafeInteger(n)&&n>=0,fakeDistrict];
assert.throws(()=>check(...args,[{id:target,districtId:'wrong-district',cityId:fakeDistrict.cityId,center:[0,0]}],[source]),/district service inputs/);
assert.equal(check(...args,[{id:target,districtId:fakeDistrict.id,cityId:fakeDistrict.cityId,center:[0,0]}],[source]),true);
assert.equal(col.verifyOriginalUnboundHealthcare({...source,settlementId:'wrong-target'}),false);assert.equal(next.serviceType({...source,settlementId:'wrong-target'}),prior);
const landOld=fs.readFileSync(path.join(sourceRoot,'rebuild/land.mjs'),'utf8');assert.equal(sha(landOld),'a5c4bd4e0c46f0daf97f69ecd7d322e654d542f0669365cccc2d5b86708bec21');const surf=Function('pixelsPerKm','overlaps',unexport(cut(landOld,'const worldPoint=','function protectedJunctions'))+';return surface')(pixelsPerKm,()=>false);
const [x,y]=source.point.map(n=>n/pixelsPerKm),poly=(a,c)=>({type:'Polygon',coordinates:[[[a,c],[a+1,c],[a+1,c+1],[a,c+1],[a,c]]]});
const [test]=next.assignServices([source],{shapes:new Map([[target,surf(poly(x-.1,y-.1))],['wrong-target',surf(poly(x+2,y+2))]])},[{id:'wrong-target'},{id:target}]);
assert.equal(test.allocated.settlementId,target);assert.equal(next.allocatedServiceType(test.source,test.allocated),candidate);
console.log(JSON.stringify({sourceOnly:true,mayActivate:false,authorizesWrite:false,actualNewGeometry:null,actualOperatingCapacity:null,originalDistricts:296,originalHealthcare:rows.length,changedCandidateOnly:changed,originalBound:bound,exactCatalogue:eligible,fullNativeUnboundSourceVerified:verified,negative,canonicalRowsSHA:evidence.canonicalRowsSHA}));
