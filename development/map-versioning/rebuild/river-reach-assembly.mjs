// Dormant national reach assembly for map-owner review. No runtime import,
// route/land rights, signature verification, fabricated confluence or write.
import {compileRiverReachPreview} from './river-reach-compiler.mjs';
const METRE=24,UPKM=24000,EPS=1e-6;
const ck=(v,m)=>{if(!v)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),point=v=>Array.isArray(v)&&v.length>=2&&v.slice(0,2).every(Number.isFinite);
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const world=p=>p.slice(0,2).map(v=>v*UPKM),segKey=(id,k)=>id+'/'+k;
const sectionEqual=(a,b)=>a.chainageM===b.chainageM&&a.widthM===b.widthM&&same(a.leftBank,b.leftBank)&&same(a.rightBank,b.rightBank);
export function describeSourceWaterJoins(source){
 const h=source?.hydrology;
 ck(h?.frame==='XL-KM-SE-1'&&source.scope?.coordinateFrame===h.frame&&source.scope?.unitsPerMetre===METRE&&/^[a-f0-9]{40}$/.test(source.hydrologyGitBlob)&&Array.isArray(h.rivers),'wrong original water source/frame');
 const by=new Map(),segments=[],bends=[],confluences=[],outlets=[];
 for(const r of h.rivers){
  ck(typeof r.id==='string'&&r.id.length>0&&!by.has(r.id)&&typeof r.name==='string'&&Array.isArray(r.path)&&r.path.length>=2&&r.path.every(point),'invalid original river source');
  by.set(r.id,r);
  for(let k=0;k<r.path.length-1;k++){
   const a=world(r.path[k]),b=world(r.path[k+1]),lengthM=Math.hypot(b[0]-a[0],b[1]-a[1])/METRE;
   ck(lengthM>0,'degenerate original source segment');
   segments.push({id:segKey(r.id,k),riverId:r.id,index:k,name:r.name,channel:[a,b],lengthM,actualWidthM:null});
   if(k) bends.push({kind:'original-axis-vertex',riverId:r.id,vertexIndex:k,point:a,incoming:segKey(r.id,k-1),outgoing:segKey(r.id,k),widthJoinAuthority:null,status:'requires-reviewed-bank-and-wet-join'});
  }
 }
 for(const start of h.rivers){
  const seen=new Set();let r=start;
  while(r.downstream!=='sea'){ck(!seen.has(r.id),'cyclic original downstream source');seen.add(r.id);r=by.get(r.downstream);ck(r,'unknown original downstream source')}
 }
 for(const r of h.rivers){
  const end=world(r.path.at(-1)),incoming=segKey(r.id,r.path.length-2);
  if(r.downstream==='sea'){
   outlets.push({kind:'original-sea-outlet',riverId:r.id,point:end,incoming,actualCoastJoinAuthority:null,status:'requires-reviewed-shoreline-join'});
   continue;
  }
  const down=by.get(r.downstream);ck(down&&down!==r,'unresolved original downstream river');
  const vertices=down.path.flatMap((p,k)=>same(world(p),end)?[k]:[]);
  // A matching source-axis point is not a measured confluence. Missing
  // or ambiguous matching vertex remains typed pending, never snap.
  const vertex=vertices.length===1?vertices[0]:null;
  confluences.push({kind:'original-downstream-claim',riverId:r.id,downstreamId:down.id,point:end,incoming,downstreamVertexIndex:vertex,downstreamSegments:vertex===null?[]:[vertex>0?segKey(down.id,vertex-1):null,vertex<down.path.length-1?segKey(down.id,vertex):null].filter(Boolean),originalAxisPointExact:vertex!==null,actualConfluenceAuthority:null,status:vertex===null?'source-confluence-vertex-unresolved':'requires-reviewed-confluence-wet-join'});
 }
 return freeze({segments,bends,confluences,outlets,actualOwnerVerified:false,formalWriteAuthorized:false,mayActivate:false});
}
export function assembleRiverReachPreviews(records,source){
 ck(Array.isArray(records)&&records.length>0&&records.length<=2048,'bounded profile list required');
 const topology=describeSourceWaterJoins(source),bySegment=new Map(topology.segments.map(s=>[s.id,s])),groups=new Map(),ids=new Set();
 for(const value of records){
  const item=compileRiverReachPreview(value,source),r=item.record,id=segKey(r.source.riverId,r.source.segmentIndex);
  ck(bySegment.has(id)&&!ids.has(r.profileId),'duplicate profile or unknown original segment');
  ids.add(r.profileId);
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(item);
 }
 const outputs={},runOwners=new Map(),report=[],acceptedPreviewJoins=[],unknownIntervals=[];
 for(const [id,items]of [...groups].sort(([a],[b])=>a<b?-1:a>b?1:0)){
  const segment=bySegment.get(id),sorted=items.slice().sort((a,b)=>a.record.sections[0].chainageM-b.record.sections[0].chainageM);
  let run=[],runs=[],cursor=0;
  function close(){
   if(!run.length)return;
   const records=run.map(c=>c.record),last=records.at(-1),first=records[0],sections=[];
   for(const r of records)sections.push(...r.sections.slice(sections.length?1:0));
   const start=sections[0].chainageM,end=sections.at(-1).chainageM;
   // Merge exact shared sections into one continuous *preview* geometry;
   // don't elevate any input receipt or bridge group, or substitute a
   // guessed section at an unknown join. Original proofs stay separate.
   const value={...structuredClone(first),profileId:'assembly-preview/'+runs.length+'/'+id,status:'planning-preview-not-signed',ownerReceiptDigest:null,sections,bridgeSurvey:{authorityVerified:false,roadEdges:[],parallelDeadEnd:null,constructionReceipt:null}};
   const owner=compileRiverReachPreview(value,source);
   const key=id+'/'+runs.length;
   runs.push({key,memberProfileIds:records.map(r=>r.profileId),startM:start,endM:end,sectionCount:sections.length,bridgeAuthority:null,actualOwnerVerified:false});
   runOwners.set(key,owner);run=[];
  }
  for(const item of sorted){
   const r=item.record,from=r.sections[0],to=r.sections.at(-1),prev=run.at(-1)?.record;
   ck(from.chainageM>=cursor,'overlapping original segment profiles');
   if(from.chainageM>cursor){
    close();unknownIntervals.push({segment:id,startM:cursor,endM:from.chainageM,actualWidthM:null,status:'unprofiled-no-implied-connection'});
   }else if(prev){
    // Exact numeric chainage and true bank coordinates/width are mandatory.
    // No approximate snap and no bank-margin jump identity.
    ck(sectionEqual(prev.sections.at(-1),from)&&prev.bankPerSideM===r.bankPerSideM,'mismatched shared bank section or planning margin');
    acceptedPreviewJoins.push({segment:id,chainageM:from.chainageM,leftProfile:prev.profileId,rightProfile:r.profileId,section:structuredClone(from),status:'exact-contiguous-shared-section-preview-only',actualOwnerVerified:false});
   }
   run.push(item);cursor=to.chainageM;
  }
  close();
  if(segment.lengthM>cursor)unknownIntervals.push({segment:id,startM:cursor,endM:segment.lengthM,actualWidthM:null,status:'unprofiled-no-implied-connection'});
  ck(cursor<=segment.lengthM+EPS,'profile extends beyond exact source segment');
  outputs[id]=runs.map(r=>r.key);
  report.push({segment:id,runs,explicitProfileCount:sorted.length,wholeSegmentProfiledPreview:!unknownIntervals.some(x=>x.segment===id),actualWidthAuthority:null});
 }
 const noProfileSegments=topology.segments.filter(s=>!groups.has(s.id)).map(s=>({segment:s.id,startM:0,endM:s.lengthM,actualWidthM:null,status:'unprofiled-no-implied-connection'}));
 // Neither source bends nor downstream claims are auto-filled by intersecting
 // proposed masks, by equal widths, by a shared point, or by a category.
 function runKey(id){ck(Object.hasOwn(outputs,id),'source segment has no explicit profile');return outputs[id]}
 function bandsForSegment(id,bounds){
  const seen=new Set(),wet=[];
  for(const k of runKey(id))for(const r of runOwners.get(k).bands(bounds)){
   const key=r.join(',');if(!seen.has(key)){seen.add(key);wet.push(r)}
  }return wet;
 }
 function widthAt(id,chainageM){
  if(!Object.hasOwn(outputs,id))return null;
  for(const k of outputs[id]){const w=runOwners.get(k).widthAt(chainageM);if(w!==null)return w}
  return null;
 }
 function previewSurface(bounds){
  // Group-specific result only; never emit a synthetic polygon or joined
  // shape over different original axes. Consumer may display planning
  // groups, but must not interpret overlapping previews as signed water.
  return freeze({groups:report.map(r=>({segment:r.segment,wet:bandsForSegment(r.segment,bounds)})).filter(r=>r.wet.length),previewOnly:true,actualOwnerVerified:false,formalWriteAuthorized:false,mayActivate:false});
 }
 return Object.freeze({topology,groups:freeze(report),acceptedPreviewJoins:freeze(acceptedPreviewJoins),unknownIntervals:freeze(unknownIntervals),noProfileSegments:freeze(noProfileSegments),widthAt,bandsForSegment,previewSurface,actualOwnerVerified:false,formalWriteAuthorized:false,mayActivate:false});
}
