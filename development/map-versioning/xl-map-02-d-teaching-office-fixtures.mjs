// Independently arranged geometric furniture envelopes for candidate rooms.
// All dimensions are explicit game design assumptions, not installed equipment,
// accessibility or fire approval, actual seats, jobs or occupancy.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {readDistrictArchive} from './xl-map-02-d-plan-archive.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),EPS=1e-7;
const auth={actualFixtures:null,actualUsableAreaM2:null,actualOperatingCapacity:null,actualJobs:null,actualFireEgressVerified:null,actualAccessibilityVerified:null,formalWriteAuthorized:false,activationEligible:false};
const refs=Object.freeze({classroom:{fixture:'student-desk-and-chair-envelope',depthM:1.25,widthM:.8},workstations:{fixture:'office-desk-and-chair-envelope',depthM:1.6,widthM:1.4},sales:{fixture:'retail-display-shelf-envelope',depthM:1,widthM:1.2},stock:{fixture:'retail-backroom-storage-shelf-envelope',depthM:1.2,widthM:1.2},counter:{fixture:'retail-service-counter-envelope',depthM:1.4,widthM:1.2},waiting:{fixture:'waiting-seat-envelope',depthM:.9,widthM:.65}});
const circulation=Object.freeze({wallMarginM:.25,centralAisleM:1.2,rowAisleM:.9,probeRadiusM:.25,policyIsLegalStandard:false});
const circulationFor=use=>['sales','stock','counter','waiting'].includes(use)?{...circulation,centralAisleM:1.5,rowAisleM:use==='waiting'?1.1:1.2}:circulation;
const rect=(x,y,w,h)=>({x,y,w,h}),inside=(r,b)=>r.x>=b.x-EPS&&r.y>=b.y-EPS&&r.x+r.w<=b.x+b.w+EPS&&r.y+r.h<=b.y+b.h+EPS,overlap=(a,b)=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>EPS&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>EPS;
const area=r=>r.w*r.h,round=n=>Math.round(n*1e9)/1e9,intersectDisk=(p,r,rad)=>Math.hypot(p.x-Math.max(r.x,Math.min(p.x,r.x+r.w)),p.y-Math.max(r.y,Math.min(p.y,r.y+r.h)))<rad-EPS;
export function arrangeCandidateFixtures(room){
 const profile=refs[room?.use],b=room?.rect,d=room?.door,circulation=circulationFor(room?.use);if(!profile||!b||!d||![b.x,b.y,b.w,b.h,d.x,d.y,d.widthM].every(Number.isFinite)||b.w<=0||b.h<=0||d.widthM<2*circulation.probeRadiusM)return null;
 const left=Math.abs(d.x-b.x)<EPS,right=Math.abs(d.x-b.x-b.w)<EPS;if(!left&&!right)return null;
 const sign=left?1:-1,x=u=>d.x+u*sign,frame=(u,v,w,z)=>rect(left?x(u):x(u+w),v,w,z),M=circulation.wallMarginM,A=circulation.rowAisleM,C=circulation.centralAisleM,R=circulation.probeRadiusM;
 const fixtures=[],aisles=[],central=frame(0,d.y-C/2,b.w,C);
 if(!inside(central,b)||central.y<b.y+M-EPS||central.y+central.h>b.y+b.h-M+EPS)return null;
 for(let u=M;u+A+profile.depthM<=b.w-M+EPS;u+=A+profile.depthM){
  const aisle=frame(u,b.y+M,A,b.h-2*M);aisles.push(aisle);
  for(const [start,end] of [[b.y+M,d.y-C/2],[d.y+C/2,b.y+b.h-M]])for(let v=start;v+profile.widthM<=end+EPS;v+=profile.widthM){
   const f=frame(u+A,v,profile.depthM,profile.widthM),approach={x:x(u+A/2),y:v+profile.widthM/2},route=[{x:d.x,y:d.y},{x:approach.x,y:d.y},approach];fixtures.push({index:fixtures.length,kind:profile.fixture,rect:f,approach,route});
  }
 }
 // Exact disjoint area partition: central strip plus row aisle slices outside
 // the central strip plus fixture envelopes. Remaining room area unallocated.
 const aisleM2=area(central)+aisles.reduce((n,a)=>n+area(a)-a.w*C,0),fixtureM2=fixtures.reduce((n,f)=>n+area(f.rect),0),residualM2=area(b)-aisleM2-fixtureM2;
 const core={scope:'candidate-room-fixture-envelope-layout-v1',candidateRoomId:room.candidateRoomId,use:room.use,roomRect:b,door:d,profile,circulation,centralAisle:central,rowAisles:aisles,fixtures,fixtureCount:fixtures.length,roomAreaM2:area(b),fixtureEnvelopeM2:fixtureM2,circulationReserveM2:aisleM2,unallocatedAreaM2:residualM2,...auth};
 const plan={...core,digest:h(core)};return validateFixtureLayout(plan)?plan:null;
}
export function validateFixtureLayout(p){
 const circulation=circulationFor(p?.use);if(!p||p.scope!=='candidate-room-fixture-envelope-layout-v1'||!Object.entries(auth).every(([k,v])=>p[k]===v)||!inside(p.centralAisle,p.roomRect)||p.fixtureCount!==p.fixtures.length||p.unallocatedAreaM2<-EPS||Math.abs(p.roomAreaM2-area(p.roomRect))>EPS)return false;
 const {digest,...core}=p;if(h(core)!==digest||JSON.stringify(p.profile)!==JSON.stringify(refs[p.use])||JSON.stringify(p.circulation)!==JSON.stringify(circulation))return false;
 const b=p.roomRect,R=circulation.probeRadiusM,fs=p.fixtures;
 if(p.centralAisle.x!==b.x||Math.abs(p.centralAisle.w-b.w)>EPS||Math.abs(p.centralAisle.h-circulation.centralAisleM)>EPS||Math.abs(p.centralAisle.y+p.centralAisle.h/2-p.door.y)>EPS||p.rowAisles.some((a,i)=>!inside(a,b)||Math.abs(a.w-circulation.rowAisleM)>EPS||a.y>p.centralAisle.y+EPS||a.y+a.h<p.centralAisle.y+p.centralAisle.h-EPS||p.rowAisles.slice(0,i).some(z=>overlap(a,z)))||fs.some((f,i)=>f.index!==i||f.kind!==p.profile.fixture||!inside(f.rect,b)||Math.abs(f.rect.w-p.profile.depthM)>EPS||Math.abs(f.rect.h-p.profile.widthM)>EPS||overlap(f.rect,p.centralAisle)||p.rowAisles.some(a=>overlap(f.rect,a))||fs.slice(0,i).some(o=>overlap(f.rect,o.rect))))return false;
 const fixtureArea=fs.reduce((n,f)=>n+area(f.rect),0),aisleArea=area(p.centralAisle)+p.rowAisles.reduce((n,a)=>n+area(a)-a.w*circulation.centralAisleM,0);
 if(Math.abs(fixtureArea-p.fixtureEnvelopeM2)>EPS||Math.abs(aisleArea-p.circulationReserveM2)>EPS||Math.abs(p.roomAreaM2-fixtureArea-aisleArea-p.unallocatedAreaM2)>EPS)return false;
 for(const f of fs){const route=f.route,fromLeft=Math.abs(p.door.x-b.x)<EPS,fixtureFront=fromLeft?f.rect.x:f.rect.x+f.rect.w,matching=p.rowAisles.filter(a=>Math.abs(a.x+a.w/2-f.approach.x)<EPS&&Math.abs((fromLeft?a.x+a.w:a.x)-fixtureFront)<EPS&&f.approach.y>=a.y+R-EPS&&f.approach.y<=a.y+a.h-R+EPS);if(matching.length!==1||Math.abs(f.approach.y-f.rect.y-f.rect.h/2)>EPS||route[1]?.x!==f.approach.x||route[1]?.y!==p.door.y||route.length!==3||route[0].x!==p.door.x||route[0].y!==p.door.y||route[2].x!==f.approach.x||route[2].y!==f.approach.y)return false;
  for(let i=1;i<route.length;i++){const a=route[i-1],z=route[i];if(a.x!==z.x&&a.y!==z.y)return false;const len=Math.hypot(z.x-a.x,z.y-a.y),steps=Math.max(1,Math.ceil(len/.1));for(let k=0;k<=steps;k++){const q={x:a.x+(z.x-a.x)*k/steps,y:a.y+(z.y-a.y)*k/steps},threshold=i===1&&Math.abs(q.x-p.door.x)<=R+EPS&&Math.abs(q.y-p.door.y)+R<=p.door.widthM/2+EPS;if(!threshold&&(q.x-R<b.x-EPS||q.x+R>b.x+b.w+EPS||q.y-R<b.y-EPS||q.y+R>b.y+b.h+EPS)||fs.some(f=>intersectDisk(q,f.rect,R)))return false}}
 }return true;
}
function unverifiedLayoutReason(r){
 const b=r.rect,d=r.door,c=circulationFor(r.use),m=c.wallMarginM;
 if(!b||!d||![b.x,b.y,b.w,b.h,d.x,d.y,d.widthM].every(Number.isFinite)||d.widthM<2*c.probeRadiusM-EPS||Math.abs(d.x-b.x)>EPS&&Math.abs(d.x-b.x-b.w)>EPS)return 'door-or-frame-unsupported';
 if(d.y-c.centralAisleM/2<b.y+m-EPS||d.y+c.centralAisleM/2>b.y+b.h-m+EPS)return 'central-aisle-and-wall-reserve-do-not-fit';
 return 'fixture-approach-geometry-not-verified';
}
const districtIds=new Set(territories.filter(t=>t.tier==='district').map(t=>t.id));
export function createTeachingOfficeFixtureReader(options={}){return createFixtureReader(options,false)}
export function createServiceFurnitureFixtureReader(options={}){return createFixtureReader(options,true)}
function createFixtureReader({manifestJson,manifestDigest,readArchive}={},service=false){
 if(typeof manifestJson!=='string'||sha(manifestJson)!==manifestDigest||typeof readArchive!=='function')throw Error('original D archive manifest required');
 const m=JSON.parse(manifestJson),entries=new Map(m.districts.map(d=>[d.districtId,d]));if(entries.size!==296||[...districtIds].some(id=>!entries.has(id))||m.completeNationalScope!==true||m.formalWriteAuthorized!==false)throw Error('national D manifest required');
 const summaries=new Map(),layoutCache=new Map(),layoutFor=r=>{const key=h([r.use,r.rect,r.door]);if(!layoutCache.has(key)){const p=arrangeCandidateFixtures(r);layoutCache.set(key,p)}const old=layoutCache.get(key);if(!old)return null;const {digest,...core}=old;core.candidateRoomId=r.candidateRoomId;return {...core,digest:h(core)}},load=id=>{const ref=entries.get(id);if(!ref)return null;const a=readDistrictArchive(readArchive(id),ref.digest);if(!a||a.districtId!==id||a.mapRevision!==m.mapRevision||a.plans.length!==ref.buildingCount)throw Error('original D district source mismatch');return a};
 const each=(a,fn)=>{for(const p of a.plans)for(const [variant,floors] of [['existing-envelope',p.existingPlateFloorPlans],['unplaced-alternative',p.unplacedAlternative?.levelPlans??[]]])for(const f of floors)for(const r of f.rooms)if(service?(p.programme==='shop'&&['sales','stock','counter'].includes(r.use)||['clinic','hospital','terminal','airport'].includes(p.programme)&&r.use==='waiting'):['classroom','workstations'].includes(r.use))fn(p,variant,f,r)};
 const readDistrict=id=>{if(summaries.has(id))return structuredClone(summaries.get(id));const a=load(id);if(!a)return null;const rows=[],samples=[];const groups=new Map();
  each(a,(p,variant,f,r)=>{const key=variant+':'+(service?p.programme+':':'')+r.use,g=groups.get(key)??{variant,...(service?{programme:p.programme,knownLayoutRoomAreaM2:0,unknownLayoutRoomAreaM2:0,unknownLayoutReasons:{}}:{}),use:r.use,rooms:0,layoutVerifiedRooms:0,unknownLayoutRooms:0,zeroFixtureGeometryRooms:0,fixtureCount:0,roomAreaM2:0,fixtureEnvelopeM2:0,circulationReserveM2:0,unallocatedAreaM2:0},layout=layoutFor(r);g.rooms++;g.roomAreaM2+=r.areaM2;if(!layout){g.unknownLayoutRooms++;if(service){g.unknownLayoutRoomAreaM2+=r.areaM2;const reason=unverifiedLayoutReason(r);g.unknownLayoutReasons[reason]=(g.unknownLayoutReasons[reason]??0)+1}}else{g.layoutVerifiedRooms++;if(service)g.knownLayoutRoomAreaM2+=r.areaM2;if(!layout.fixtureCount)g.zeroFixtureGeometryRooms++;g.fixtureCount+=layout.fixtureCount;for(const k of ['fixtureEnvelopeM2','circulationReserveM2','unallocatedAreaM2'])g[k]+=layout[k];if(!samples.some(s=>s.variant===variant&&s.use===r.use&&(!service||s.programme===p.programme)))samples.push({variant,...(service?{programme:p.programme}:{}),use:r.use,id:p.id,level:f.level,candidateRoomId:r.candidateRoomId,layoutDigest:layout.digest})}groups.set(key,g)});
  rows.push(...groups.values());const core={scope:service?'candidate-retail-waiting-fixture-district-v1':'candidate-teaching-office-fixture-district-v1',districtId:id,sourceRevision:m.mapRevision,sourceDistrictDigest:entries.get(id).digest,variantsNeverAdditive:true,rows,samples,...auth};const result={...core,digest:h(core)};summaries.set(id,result);return structuredClone(result)};
 return Object.freeze({readDistrict,readRoom(q){const a=load(q?.districtId);if(!a)return null;let result=null;each(a,(p,v,f,r)=>{if(p.id===q.id&&v===q.variant&&f.level===q.level&&r.candidateRoomId===q.candidateRoomId)result=arrangeCandidateFixtures(r)});return result&&result.digest===q.layoutDigest?result:null},readNational(){const core={scope:service?'national-candidate-retail-waiting-fixture-layout-summary-v1':'national-candidate-teaching-office-fixture-layout-summary-v1',sourceRevision:m.mapRevision,manifestDigest,districts:[...entries.keys()].map(readDistrict),...auth};return {...core,digest:h(core)}}});
}
export function renderFixtureLayoutSvg(p){
 if(!validateFixtureLayout(p))return null;const b=p.roomRect,draw=(r,fill)=>'<rect x="'+round(r.x-b.x)+'" y="'+round(r.y-b.y)+'" width="'+round(r.w)+'" height="'+round(r.h)+'" fill="'+fill+'" stroke="#28323a" stroke-width=".025"/>';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.2 -.2 '+(b.w+.4)+' '+(b.h+.4)+'" style="width:100%;height:auto" role="img" aria-label="候选家具或货架占位 非实际设备">'+draw(b,'#fff')+draw(p.centralAisle,'#ffffbf')+p.rowAisles.map(a=>draw(a,'#ffffbf')).join('')+p.fixtures.map(f=>draw(f.rect,'#a9cfe9')).join('')+'</svg>';
}
export function createTeachingOfficeFixtureHandler(options={}){return createFurnitureFixtureHandler(options,false)}
export function createServiceFurnitureFixtureHandler(options={}){return createFurnitureFixtureHandler(options,true)}
function createFurnitureFixtureHandler({authorize,readCurrentManifestDigest,readRoom}={},service=false){
 if([authorize,readCurrentManifestDigest,readRoom].some(f=>typeof f!=='function'))throw Error('candidate source-bound readers required');
 const path=service?'/candidate-retail-waiting-fixture':'/candidate-teaching-office-fixture',keys=['manifestDigest','districtId','id','variant','level','candidateRoomId','layoutDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
 return async req=>{const u=new URL(req.url),svg=u.pathname===path+'/svg';if(!svg&&u.pathname!==path)return deny(404);if(req.method!=='GET')return deny(405);
 const q=Object.fromEntries(keys.map(k=>[k,u.searchParams.get(k)]));if([...u.searchParams].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||![q.manifestDigest,q.layoutDigest].every(v=>/^[a-f0-9]{64}$/.test(v))||!districtIds.has(q.districtId)||!['existing-envelope','unplaced-alternative'].includes(q.variant)||!/^\d+$/.test(q.level)||!q.id||!q.candidateRoomId)return deny(400);q.level=Number(q.level);
 try{if(await authorize(req,q)!==true)return deny(403);if(await readCurrentManifestDigest()!==q.manifestDigest)return deny(409);const p=await readRoom(q);if(await readCurrentManifestDigest()!==q.manifestDigest)return deny(409);if(await authorize(req,q)!==true)return deny(403);if(!p||p.digest!==q.layoutDigest||p.candidateRoomId!==q.candidateRoomId||!validateFixtureLayout(p)||(service?!['sales','stock','counter','waiting'].includes(p.use):!['classroom','workstations'].includes(p.use)))return deny(503);
 return new Response(svg?renderFixtureLayoutSvg(p):JSON.stringify(p),{headers:{...headers,'Content-Type':svg?'image/svg+xml; charset=utf-8':'application/json; charset=utf-8'}})}catch{return deny(503)}};
}
