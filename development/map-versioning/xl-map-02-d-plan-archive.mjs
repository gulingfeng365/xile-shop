// Deterministic portable candidate archives; not serving resources.
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {expand} from '../../site/city2d-roam.js';
import {originY,width,region,simulate} from '../../site/city2d-region.js';
import {surveyNonresidential} from './xl-map-02-d-survey.mjs';
import {createFloorPlanCandidate,validateFloorGeometry} from './xl-map-02-d-floorplan.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const validId=s=>typeof s==='string'&&/^YD-[A-Z0-9-]+$/.test(s);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function verifyOriginalDoor(map,record){
 if(!record||typeof record.id!=='string'||!Number.isSafeInteger(record.i)||!Number.isSafeInteger(record.j))return false;
 const t=map.at(record.i*width+300,originY(record.j)+200);
 const l=t?.lots?.find(l=>l.plotId===record.id),door=t?.stops?.[record.id];
 if(!l||!Array.isArray(door)||door.slice(0,2).some(v=>!Number.isFinite(v)))return false;
 return t.key===record.tileKey&&l.facing===record.originalFacing&&eq(record.originalDoorWorld,door.slice(0,2))&&
   eq(record.footprintRectWorld,[t.x+l.u-l.w/2,t.y+l.v-l.footprint,l.w,l.footprint]);
}
export function createDistrictArchive(map,district,mapRevision){
 if(!validId(district?.district)||typeof mapRevision!=='string'||!mapRevision||!Array.isArray(district.buildings))return null;
 const plans=[];
 for(const record of district.buildings){
  const candidate=createFloorPlanCandidate(record);
  if(!candidate)continue;
  if([...candidate.existingPlateFloorPlans,...candidate.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f)))throw Error('invalid plan '+candidate.id);
  const originalDoorVerified=verifyOriginalDoor(map,record);
  plans.push({...candidate,sourceDistrictId:district.district,sourceTileKey:record.tileKey,originalDoorVerified,sourceFootprintRectWorld:record.footprintRectWorld});
 }
 const archive={scope:'isolated-architecture-plan-archive-v1',mapRevision,districtId:district.district,cityId:district.city,plans,formalWriteAuthorized:false};
 const json=JSON.stringify(archive),digest=hash(json);
 return {archive,json,digest,summary:{districtId:district.district,cityId:district.city,buildingCount:plans.length,
  originalDoorsVerified:plans.filter(p=>p.originalDoorVerified).length,fitCount:plans.filter(p=>p.existingEnvelopeGeometryFits).length,
  unplacedCount:plans.filter(p=>p.unplacedAlternative).length,digest}};
}
export function readDistrictArchive(json,expectedDigest){
 if(typeof json!=='string'||hash(json)!==expectedDigest)return null;
 try{
  const a=JSON.parse(json);
  if(a.scope!=='isolated-architecture-plan-archive-v1'||a.formalWriteAuthorized!==false||!validId(a.districtId)||typeof a.mapRevision!=='string'||!Array.isArray(a.plans))return null;
  const ids=new Set();
  for(const p of a.plans){
   if(ids.has(p.id)||p.sourceDistrictId!==a.districtId||p.constructionEligible!==false||p.actualOperatingCapacity!==null||p.actualFunctionalFit!==null||
      [...p.existingPlateFloorPlans,...p.unplacedAlternative?.levelPlans??[]].some(f=>!validateFloorGeometry(f)))return null;
   if(p.unplacedAlternative&&p.unplacedAlternative.placement!==null)return null;
   ids.add(p.id);
  }
  return a;
 }catch{return null}
}
export function renderCandidateFloorSVG(plan,placement,level){
 const f=(placement==='existing-envelope'?plan.existingPlateFloorPlans:placement==='unplaced-alternative'?plan.unplacedAlternative?.levelPlans:null)?.find(f=>f.level===level);
 if(!f||!validateFloorGeometry(f)||plan.scope!=='isolated-architectural-candidate-only'||plan.constructionEligible!==false)return null;
 const W=f.widthM,H=f.depthM, textsize=Math.max(.24,Math.min(.6,W/40));
 const shape=(r,fill)=>`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${fill}" stroke="#253343" stroke-width=".04"/>`;
 const door=r=>`<path d="M${r.x} ${r.y-r.widthM/2} V${r.y+r.widthM/2}" stroke="#21a179" stroke-width=".14"/>`;
 const room=r=>shape(r.rect,r.use==='equipment'?'#d6dbe9':'#bde0fe')+
  `<text x="${r.rect.x+r.rect.w/2}" y="${r.rect.y+r.rect.h/2}" text-anchor="middle" font-size="${textsize}">${escape(r.use)}</text>`+door(r.door);
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.3 -1 ${W+.6} ${H+1.4}" width="960" height="${Math.ceil(960*(H+1.4)/(W+.6))}" style="max-width:100%;height:auto" role="img" aria-label="${escape(plan.id+' candidate floor '+level)}"><title>${escape(plan.id+' '+placement+' floor '+level+' — candidate only, not approved')}</title><rect x="0" y="0" width="${W}" height="${H}" fill="#fff" stroke="#253343" stroke-width=".07"/>${f.common.map(r=>shape(r,r.kind==='corridor'?'#fff3b0':r.kind==='vertical-circulation-reserve'?'#f9c6c9':'#eeeeee')).join('')}${f.rooms.map(room).join('')}${f.verticalLink?door(f.verticalLink.door):''}<path d="M${f.entry.x-f.entry.widthM/2} 0 H${f.entry.x+f.entry.widthM/2}" stroke="#21a179" stroke-width=".14"/><text x="0" y="-.3" font-size="${textsize}">${escape('CANDIDATE ONLY · '+plan.id+' · '+placement+' · '+W.toFixed(2)+'×'+H.toFixed(2)+'m')}</text></svg>`;
}
export function exportNationalPlanArchives({map,survey,mapRevision,outputDir,districtId=null}){
 if(!survey||survey.districts?.length!==296||typeof outputDir!=='string'||!outputDir||typeof mapRevision!=='string'||!mapRevision)throw Error('invalid export input');
 const districts=districtId?survey.districts.filter(d=>d.district===districtId):survey.districts;
 if(!districts.length)throw Error('unknown district');
 const root=resolve(outputDir);mkdirSync(root,{recursive:true});
 const summaries=[];
 for(const d of districts){
  const result=createDistrictArchive(map,d,mapRevision);
  if(!result||!readDistrictArchive(result.json,result.digest))throw Error('archive validation failed');
  writeFileSync(join(root,d.district+'.json'),result.json,{flag:'wx'});
  summaries.push(result.summary);
 }
 const manifest={scope:'isolated-architecture-archive-manifest-v1',mapRevision,completeNationalScope:!districtId,districtCount:summaries.length,districts:summaries,formalWriteAuthorized:false};
 const json=JSON.stringify(manifest);
 writeFileSync(join(root,'manifest.json'),json,{flag:'wx'});
 return {...manifest,digest:hash(json)};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const [outputDir,mapRevision,districtId]=process.argv.slice(2);
 if(!outputDir||!mapRevision)throw Error('usage: CITY_NATIONAL=1 node xl-map-02-d-plan-archive.mjs <new-output-dir> <pinned-map-revision> [district-id]');
 const map=expand(region(simulate(0)),0,()=>{});
 const rows=JSON.parse(readFileSync(new URL('../society/world63-pop-district-settlement-candidate.json',import.meta.url),'utf8'));
 const result=exportNationalPlanArchives({map,survey:surveyNonresidential(map,rows),mapRevision,outputDir,districtId});
 console.log(JSON.stringify({districtCount:result.districtCount,buildingCount:result.districts.reduce((n,d)=>n+d.buildingCount,0),digest:result.digest}));
}
