// Bridge B's actual visual-only road review evidence into A's existing local
// candidate editor. No new HTTP route, no activation/write to a real map.
import {createHash} from 'node:crypto';
import {roadShadowVisualPackage} from './xl-map-02-b-road-shadow.mjs';
import {reviewRoadShadowLineImpact} from './xl-map-02-b-road-line-impact.mjs';
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const sha=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const samePin=(a,b)=>a?.sourceRevision===b?.sourceRevision&&a?.manifestDigest===b?.manifestDigest;
const rawRecord=o=>{const {appearanceDigest,geometryDigest,objectDigest,...r}=o;return r};
function linePin(l){
 return {lineId:l.lineId,pathDigest:l.pathDigest,dependencyDigest:hash([l.source,l.physicalId,l.pathDigest,l.stationDigest,l.shardPins,l.seamPins,l.transitions,l.unknown])};
}
function matches(record,expected){return record&&hash(record)===hash(expected)}
export function createRoadEditorBridge(world,{report,index,locator,transit,expectedBaseDigest,readCurrentPins}){
 if(!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||!samePin(index?.pin,transit?.snapshot))throw new Error('explicit current original candidate and line pin required');
 const pack=roadShadowVisualPackage(world,report,{index,locator,transit}),impacts=reviewRoadShadowLineImpact(world,{operations:pack.operations,index,transit}),byImpact=new Map(impacts.map(r=>[r.overlayId,r]));
 const lines=new Map(transit.lines.map(l=>[l.lineId,l])),sourcePin={...index.pin},records=new Map();
 for(const op of pack.operations){
  const impact=byImpact.get(op.id);
  if(!impact)throw new Error('missing B actual local impact evidence');
  const lineIds=[...new Set(impact.impacted.map(r=>r.lineId).concat(impact.shardOnly))].sort();
  const lineReviewPin=lineIds.map(id=>{const l=lines.get(id);if(!l?.pathDigest)throw new Error('missing original line path pin');return linePin(l)});
  const record=structuredClone(op.record);
  record.appearance={...record.appearance,candidateBaseDigest:expectedBaseDigest,sourceManifestPin:sourcePin,localImpactDigest:impact.impactDigest,lineReviewPin,previewOnly:true};
  records.set(op.id,record);
 }
 function current(){
  try{
   const p=readCurrentPins();
   if(!samePin(sourcePin,p?.index?.pin)||!samePin(sourcePin,p?.transit?.snapshot))return null;
   const currentShards=new Map(p.index.shards.map(s=>[s.districtId,s])),currentLines=new Map(p.transit.lines.map(l=>[l.lineId,l]));
   if(currentShards.size!==296||currentLines.size!==lines.size)return null;
   for(const [id,old] of lines){const now=currentLines.get(id);if(!now||now.pathDigest!==old.pathDigest||now.stationDigest!==old.stationDigest)return null}
   for(const record of records.values()){
    if(record.dependencies.some(d=>currentShards.get(d.districtId)?.digest!==d.shardDigest))return null;
    if(record.appearance.lineReviewPin.some(pin=>!currentLines.get(pin.lineId)||!matches(linePin(currentLines.get(pin.lineId)),pin)))return null;
    // Legacy path unknown is not certified unchanged if its source becomes
    // known; send the entire candidate back for refreshed evidence then.
    for(const id of record.appearance.unknownSourceLines)if(currentLines.get(id)?.pathDigest!==null)return null;
   }
   return {currentLines,currentShards};
  }catch{return null}
 }
 function pendingRequest(requestId){
  if(!current())return null;
  return {expectedBaseDigest,requestId,operations:[...records.values()].map(record=>({operation:'add-visual',id:record.id,expectedObjectDigest:null,record:structuredClone(record)})),declaredDistricts:[...pack.declaredDistricts]};
 }
 function verifyOwnerRecord(record,ctx){
  if(!current()||ctx?.pin?.world!=='YD'||ctx.pin.revision!==sourcePin.sourceRevision||ctx.pin.manifestDigest!==sourcePin.manifestDigest)return false;
  if(ctx.operation==='remove-visual'){
   const old=ctx.previous,expected=records.get(old?.id);
   return record===null&&!!expected&&matches(rawRecord(old),expected);
  }
  if(!['add-visual','base'].includes(ctx.operation))return false;
  return record?.layer==='visual'&&records.has(record.id)&&matches(record,records.get(record.id));
 }
 // A editor GET adapter is supplied by caller. Only exact candidate record
 // readback is used; 403/transport/stale payload -> unknown, never absence.
 async function readCandidate(snapshotDigest,reader){
  const now=current();
  if(!sha(snapshotDigest)||typeof reader?.object!=='function'||typeof reader?.district!=='function'||!now)return null;
  // Read the exact affected district index first: A returns the same 404 for
  // nonexistent snapshot and absent object, so object 404 alone isn't proof
  // of a withdrawn overlay. District read also checks explicit permission.
  const ds=new Map();
  for(const districtId of pack.declaredDistricts){
   let res;try{res=await reader.district({snapshotDigest,districtId})}catch{return null}
   if(res?.status!==200||!current())return null;
   let body;try{body=await res.json()}catch{return null}
   const d=body?.value;
   if(!d||body.activationEligible!==false||body.scope!=='candidate-object-overlay-only'||d.districtId!==districtId||d.baseShardDigest!==now.currentShards.get(districtId)?.digest||!Array.isArray(d.visual))return null;
   ds.set(districtId,d);
  }
  const result=[];
  for(const [id,expected] of records){
   let res;
   try{res=await reader.object({snapshotDigest,id})}catch{return null}
   if(!current())return null;
   const refs=expected.dependencies.map(d=>ds.get(d.districtId)?.visual.find(v=>v.id===id));
   if(res?.status===404){if(refs.some(Boolean))return null;result.push({id,present:false,objectDigest:null});continue}
   if(res?.status!==200)return null;
   let body;
   try{body=await res.json()}catch{return null}
   const actual=body?.value;
   if(!current()||body?.activationEligible!==false||body.scope!=='candidate-object-overlay-only'||!actual||!sha(actual.objectDigest)||!matches(rawRecord(actual),expected)||refs.some(r=>r?.digest!==actual.objectDigest))return null;
   result.push({id,present:true,objectDigest:actual.objectDigest});
  }
  return {snapshotDigest,overlays:result,activationEligible:false};
 }
 async function compareCandidates(beforeDigest,afterDigest,readObject){
  const before=await readCandidate(beforeDigest,readObject),after=await readCandidate(afterDigest,readObject);
  if(!before||!after)return {status:'unverified-or-stale-candidate-read',activationEligible:false,affectedLineIds:[],physicalRouteInvalidation:null};
  const affected=new Set(),changed=[];
  for(let i=0;i<before.overlays.length;i++){
   const a=before.overlays[i],b=after.overlays[i];
   if(a.present===b.present&&a.objectDigest===b.objectDigest)continue;
   changed.push(a.id);
   for(const l of records.get(a.id).appearance.lineReviewPin)affected.add(l.lineId);
  }
  const unknown=[...lines.values()].filter(l=>!l.pathDigest).map(l=>l.lineId),retained=[...lines.values()].filter(l=>l.pathDigest&&!affected.has(l.lineId)).map(l=>l.lineId);
  return {status:'candidate-visual-review-delta',changedOverlayIds:changed,affectedLineIds:[...affected].sort(),retainedLineIds:retained,unknownPathLineIds:unknown,
   // Candidate review cache may need refresh; original topology is not a
   // formal view of production or a physical route version change.
   physicalRouteInvalidation:[],physicalTopologyChanged:false,recommendationEligible:false,activationEligible:false};
 }
 return Object.freeze({pendingRequest,verifyOwnerRecord,readCandidate,compareCandidates,overlayIds:Object.freeze([...records.keys()])});
}
