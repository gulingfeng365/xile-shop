// Independent enlarged freight handling and stock layout from the exact old
// D candidate/source geometry. No land, construction or vehicle authorization.
import {createHash} from 'node:crypto';
import {territories} from '../../site/city2d-territories.js';
import {readDistrictArchive,renderCandidateFloorSVG} from './xl-map-02-d-plan-archive.mjs';
import {createExplicitProgrammeFloorPlan,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
import {arrangeCandidateFixtures,validateFixtureLayout} from './xl-map-02-d-teaching-office-fixtures.mjs';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),sha=x=>createHash('sha256').update(x).digest('hex'),districtIds=new Set(territories.filter(t=>t.tier==='district').map(t=>t.id));
const auth={actualLandRights:null,actualVehicleAccess:null,actualLoadingBerthAccess:null,actualProductionThroughput:null,actualEquipment:null,actualWarehouseCapacity:null,formalWriteAuthorized:false,activationEligible:false};
const makeSpecs=()=>{const spaces=[['freight-handling',200],['stock',160],['loading',80],['aisle-example-3.658m-by-15m',54.87]].map(([use,areaM2])=>({use,areaM2,basis:'independent-game-planning-reference',reference:null})),commonM2=80,equipmentM2=40,grossM2=spaces.reduce((n,x)=>n+x.areaM2,0)+commonM2+equipmentM2;return [{level:1,spaces,commonM2,equipmentM2,grossM2}]};
const scenario='freight-wide-reference-v1';
function targeted(f){return f.rooms.filter(r=>['freight-handling','stock'].includes(r.use))}
export function deriveFreightWideAlternative(old){
 if(old?.programme!=='logistics'||!old.originalDoorVerified||!old.existingEnvelope||!old.unplacedAlternative?.levelPlans.length||old.unplacedAlternative.placement!==null||old.constructionEligible!==false)return null;
 const previous=old.unplacedAlternative.levelPlans[0],oldLayouts=targeted(previous).map(r=>arrangeCandidateFixtures(r,'industrial:'+r.use));
 const record={id:old.id,doorMapped:true,footprintRectWorld:old.sourceFootprintRectWorld,originalFacing:old.existingEnvelope.face,originalDoorWorld:old.existingEnvelope.originalMarkerWorld,mappedLevels:null};
 const raw=createExplicitProgrammeFloorPlan(record,{key:scenario,specs:makeSpecs(),logisticsCorridor:true});
 if(!raw?.unplacedAlternative||raw.unplacedAlternative.placement!==null||!raw.unplacedAlternative.levelPlans.every(validateFloorGeometry))return null;
 const f=raw.unplacedAlternative.levelPlans[0],updated={...f,candidateFloorId:f.candidateFloorId+':'+scenario,rooms:f.rooms.map(r=>({...r,candidateRoomId:r.candidateRoomId+':'+scenario}))};
 const plan={...raw,existingPlateFloorPlans:[],existingEnvelopeGeometryFits:null,unplacedAlternative:{...raw.unplacedAlternative,levelPlans:[updated]},sourceDistrictId:old.sourceDistrictId,sourceTileKey:old.sourceTileKey,sourceFootprintRectWorld:old.sourceFootprintRectWorld,originalDoorVerified:true};
 const layouts=targeted(updated).map(r=>arrangeCandidateFixtures(r,'industrial:'+r.use));
 if(layouts.length!==2||layouts.some(l=>!l||!validateFixtureLayout(l)))return null;
 const core={scope:'independent-freight-wide-candidate-alternative-v1',sourceBuildingId:old.id,districtId:old.sourceDistrictId,sourceTileKey:old.sourceTileKey,sourcePlanDigest:h(old),sourceOriginalMarkerWorld:old.existingEnvelope.originalMarkerWorld,sourceOriginalFootprintRectWorld:old.sourceFootprintRectWorld,oldUnplacedGrossM2:previous.grossM2,newUnplacedGrossM2:updated.grossM2,additionalCandidateGrossM2:updated.grossM2-previous.grossM2,oldFixtureLayouts:oldLayouts.map(l=>l?{use:l.use,digest:l.digest,fixtureCount:l.fixtureCount}:null),newFixtureLayouts:layouts.map(l=>({use:l.use,digest:l.digest,fixtureCount:l.fixtureCount,areaM2:l.roomAreaM2,circulationReserveM2:l.circulationReserveM2,fixtureEnvelopeM2:l.fixtureEnvelopeM2,unallocatedAreaM2:l.unallocatedAreaM2})),plan,layouts,alternativesExclusive:true,placement:null,structureAndLegalStoreysUnknown:true,...auth};
 return {...core,digest:h(core)}
}
export function createFreightWideAlternativeReader({manifestJson,manifestDigest,readArchive}={}){
 if(typeof manifestJson!=='string'||sha(manifestJson)!==manifestDigest||typeof readArchive!=='function')throw Error('original archive manifest required');
 const m=JSON.parse(manifestJson),refs=new Map(m.districts.map(x=>[x.districtId,x]));if(m.completeNationalScope!==true||m.formalWriteAuthorized!==false||refs.size!==296||[...districtIds].some(id=>!refs.has(id)))throw Error('national archive required');
 const cache=new Map(),readDistrict=id=>{if(cache.has(id))return structuredClone(cache.get(id));const ref=refs.get(id);if(!ref)return null;const a=readDistrictArchive(readArchive(id),ref.digest);if(!a||a.districtId!==id||a.mapRevision!==m.mapRevision||a.plans.length!==ref.buildingCount)throw Error('original freight source mismatch');
 const sources=a.plans.filter(p=>p.programme==='logistics'),rows=[],unverified=[];for(const p of sources){const q=deriveFreightWideAlternative(p);if(q)rows.push(q);else unverified.push({sourceBuildingId:p.id,sourcePlanDigest:h(p),reason:'candidate-geometry-or-original-source-unverified'})}
 const core={scope:'district-freight-wide-alternative-review-v1',districtId:id,sourceDistrictDigest:ref.digest,sourceBuildings:sources.length,rows,unverified,...auth};const report={...core,digest:h(core)};cache.set(id,report);return structuredClone(report)};
 return Object.freeze({readDistrict,readCandidate(q){const p=readDistrict(q?.districtId)?.rows.find(r=>r.sourceBuildingId===q.id);return p?.digest===q?.candidateDigest?p:null},readNational(){const rows=[...refs.keys()].map(id=>{const d=readDistrict(id);return {districtId:id,sourceDistrictDigest:d.sourceDistrictDigest,districtReviewDigest:d.digest,sourceBuildings:d.sourceBuildings,unverified:d.unverified,alternatives:d.rows.map(r=>({sourceBuildingId:r.sourceBuildingId,digest:r.digest,oldUnplacedGrossM2:r.oldUnplacedGrossM2,newUnplacedGrossM2:r.newUnplacedGrossM2,additionalCandidateGrossM2:r.additionalCandidateGrossM2,oldFixtureLayouts:r.oldFixtureLayouts,newFixtureLayouts:r.newFixtureLayouts,placement:null}))}});const core={scope:'national-freight-wide-alternative-review-v1',sourceRevision:m.mapRevision,manifestDigest,districts:rows,alternativesExclusive:true,...auth};return {...core,digest:h(core)}}});
}
export function renderFreightWideCandidateSvg(p){
 if(!p||p.placement!==null||!Object.entries(auth).every(([k,v])=>p[k]===v)||!p.layouts.every(validateFixtureLayout))return null;const {digest,...core}=p;if(h(core)!==digest)return null;
 const svg=renderCandidateFloorSVG(p.plan,'unplaced-alternative',1);if(!svg)return null;
 const shapes=p.layouts.flatMap(l=>l.fixtures.map(f=>'<rect x="'+f.rect.x+'" y="'+f.rect.y+'" width="'+f.rect.w+'" height="'+f.rect.h+'" fill="#375f89" fill-opacity=".65" stroke="#1a2a3b" stroke-width=".03"/>')).join('');
 return svg.replace('role="img"','role="img"').replace(/aria-label="[^"]*"/,'aria-label="独立货运扩大候选 未放置 车辆装卸未验证"').replace('</svg>',shapes+'</svg>');
}
export function createFreightWideAlternativeHandler({authorize,readCurrentManifestDigest,readCandidate}={}){
 if([authorize,readCurrentManifestDigest,readCandidate].some(f=>typeof f!=='function'))throw Error('candidate source-bound readers required');
 const path='/candidate-freight-wide-alternative',keys=['manifestDigest','districtId','id','candidateDigest'],headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"},deny=status=>new Response(null,{status,headers});
 return async req=>{const u=new URL(req.url),svg=u.pathname===path+'/svg';if(!svg&&u.pathname!==path)return deny(404);if(req.method!=='GET')return deny(405);const q=Object.fromEntries(keys.map(k=>[k,u.searchParams.get(k)]));if([...u.searchParams].length!==keys.length||keys.some(k=>u.searchParams.getAll(k).length!==1)||![q.manifestDigest,q.candidateDigest].every(v=>/^[a-f0-9]{64}$/.test(v))||!districtIds.has(q.districtId)||!q.id)return deny(400);
 try{if(await authorize(req,q)!==true)return deny(403);if(await readCurrentManifestDigest()!==q.manifestDigest)return deny(409);const p=await readCandidate(q);if(await readCurrentManifestDigest()!==q.manifestDigest)return deny(409);if(await authorize(req,q)!==true)return deny(403);if(!p||p.digest!==q.candidateDigest||p.sourceBuildingId!==q.id||p.districtId!==q.districtId||p.placement!==null||!Object.entries(auth).every(([k,v])=>p[k]===v))return deny(503);const {digest,...core}=p;if(h(core)!==digest)return deny(503);const rendered=svg?renderFreightWideCandidateSvg(p):JSON.stringify(p);if(!rendered)return deny(503);
 return new Response(rendered,{headers:{...headers,'Content-Type':svg?'image/svg+xml; charset=utf-8':'application/json; charset=utf-8'}})}catch{return deny(503)}};
}
