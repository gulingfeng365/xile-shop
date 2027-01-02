// F candidate visual layers: stable scoped IDs, content revisions, A-pinned
// reads. This layer cannot write A, move geometry, or change formal state.
import {createHash} from 'node:crypto';
import {buildQinglanPlan} from './xl-map-02-f-qinglan.mjs';
import {buildStreetscapeCandidate,reviewTreePointsAgainstB} from './xl-map-02-f-streetscape.mjs';
import {composeQinglanRead} from './xl-map-02-f-composition.mjs';
import {buildStreetSegmentLayouts} from './xl-map-02-f-segments.mjs';
import {previewData,renderQinglanInteractive} from './xl-map-02-f-preview.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const fail=s=>{throw Error(s)};
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hex=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const opaque=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const idFor=(district,block,kind,slot)=>'xl-map-f/'+district+'/'+block+'/'+kind+'/'+slot;
function tileObjectIds(district,block){
 const out=[];
 for(const p of block.paintPatches){
  // Slot within original block's local paint grid; not a property address.
  const axis=p.axis,start=axis==='horizontal'?p.localBounds[0]:p.localBounds[1];
  out.push({id:idFor(district,block.blockKey,'paving',[axis,p.side===1?'positive':'negative',start].join('-')),
   kind:'paving-visual-only',blockKey:block.blockKey,geometryDigest:block.geometryDigest,localBounds:p.localBounds,
   physicalOccupancyChanged:false,paintAreaM2:p.paintAreaM2});
 }
 for(const p of block.treeProposals){
  const [u,v]=p.localPoint;
  out.push({id:idFor(district,block.blockKey,'tree-review',[u,v].join('-')),
   kind:'tree-review-point-not-planted',blockKey:block.blockKey,geometryDigest:block.geometryDigest,
   localPoint:p.localPoint,knownBPathStatus:p.knownBPathStatus,needs:p.needs,formalPlantingEligible:false});
 }
 return out;
}
const sourceLayer=d=>({districtId:d.districtId,shardDigest:d.shardDigest,
 sourceBlocks:d.sourceBlocks,retainedDoorIds:d.retainedDoorIds,objects:d.objects,segments:d.segments});
const sealLayer=layer=>({...layer,layerDigest:hash(layer)});
const sealPackage=pack=>({...pack,packageDigest:hash(pack)});
function bareLayer(layer){const {layerDigest,...bare}=layer;return bare;}
function barePackage(pack){const {packageDigest,...bare}=pack;return bare;}
function assertPackage(pack){
 if(pack?.schema!=='xl-map-02-f-visual-layer-package-v1'||pack.activationEligible!==false||pack.formalValidationComplete!==false||
    !pack.aPin?.sourceRevision||!opaque(pack.aPin?.manifestDigest)||!Array.isArray(pack.layers)||
    pack.layers.length!==6||new Set(pack.layers.map(l=>l.districtId)).size!==6||
    pack.packageDigest!==hash(barePackage(pack)))fail('invalid visual layer package');
 for(const l of pack.layers){
  if(l.layerDigest!==hash(bareLayer(l))||l.shardId!==l.districtId||!opaque(l.shardDigest)||
     l.sourceBlocks.length!==9||new Set(l.sourceBlocks.map(x=>x.blockKey)).size!==9||
     !l.sourceBlocks.every(b=>opaque(b.geometryDigest))||
     l.geometryChanged!==false||l.rightsChanged!==false||l.style.facadePalette.length!==3||
     ![...l.style.facadePalette,l.style.surfacePalette,l.style.pavingColor].every(hex)||
     new Set(l.objects.map(o=>o.id)).size!==l.objects.length||
     !l.objects.every(o=>o.id.startsWith('xl-map-f/'+l.districtId+'/'+o.blockKey+'/')&&
       l.sourceBlocks.some(b=>b.blockKey===o.blockKey&&b.geometryDigest===o.geometryDigest)&&
       (o.kind==='paving-visual-only'?o.physicalOccupancyChanged===false&&o.localBounds.length===4:
        o.kind==='tree-review-point-not-planted'&&o.formalPlantingEligible===false&&o.localPoint.length===2))||
     !Array.isArray(l.segments)||l.segments.length!==3||new Set(l.segments.map(s=>s.id)).size!==3||
     !l.segments.every(s=>s.id.startsWith('xl-map-f/'+l.districtId+'/'+s.blockKey+'/street-segment/')&&s.geometryChanged===false&&s.obstacleAdded===false&&l.sourceBlocks.some(b=>b.blockKey===s.blockKey&&b.geometryDigest===s.geometryDigest))||
     l.sourceDigest!==hash(sourceLayer(l)))fail('invalid district visual layer '+l.districtId);
 }
}
export function createVisualLayerPackage({a,b=null}={}){
 const p=buildQinglanPlan(),proof=composeQinglanRead({a,b});
 if(proof.ownerStatus.a!=='shadow-index-read'||proof.coverage.verifiedAIndexBlocks!==54)fail('A shadow pin required');
 const street=reviewTreePointsAgainstB(buildStreetscapeCandidate(p),proof),layouts=buildStreetSegmentLayouts(p);
 const layers=p.rows.map(row=>{
  const id=row.districtId,verified=proof.rows.find(q=>q.districtId===id),s=street.rows.find(r=>r.districtId===id);
  if(!verified.shardDigest||verified.shardId!==id)fail('missing district shadow pin');
  const layer={schema:'xl-map-02-f-visual-district-v1',districtId:id,shardId:id,shardDigest:verified.shardDigest,
   sourceBlocks:s.blocks.map(b=>({blockKey:b.blockKey,geometryDigest:b.geometryDigest})),
   retainedDoorIds:s.blocks.flatMap(b=>b.retainedDoorIds),
   objects:s.blocks.flatMap(b=>tileObjectIds(id,b)),
   segments:layouts.rows.find(q=>q.districtId===id).selected.map(s=>({...s,id:idFor(id,s.blockKey,'street-segment',[s.axis,s.side,s.start].join('-'))})),style:{role:row.visualCandidate.role,
     facadePalette:row.visualCandidate.facadePalette,surfacePalette:row.visualCandidate.surfacePalette,pavingColor:'#2a9d8f'},
   geometryChanged:false,rightsChanged:false,revision:1,previousLayerDigest:null};
  return sealLayer({...layer,sourceDigest:hash(sourceLayer(layer))});
 });
 const pack=sealPackage({schema:'xl-map-02-f-visual-layer-package-v1',scope:'local-visual-overlay-only',
   aPin:{sourceRevision:proof.sourceRevision,manifestDigest:proof.manifestDigest},layers,
   activationEligible:false,formalValidationComplete:false});
 assertPackage(pack);return pack;
}
export function reviseDistrictVisualStyle(pack,{expectedPackageDigest,districtId,expectedLayerDigest,style}={}){
 assertPackage(pack);
 if(pack.packageDigest!==expectedPackageDigest)fail('stale visual package');
 const old=pack.layers.find(l=>l.districtId===districtId);
 if(!old||old.layerDigest!==expectedLayerDigest)fail('stale district visual layer');
 if(!style||Object.keys(style).some(k=>!['facadePalette','surfacePalette','pavingColor'].includes(k)))fail('unsupported visual edit');
 const nextStyle={...old.style,...style};
 if(!Array.isArray(nextStyle.facadePalette)||nextStyle.facadePalette.length!==3||
    ![...nextStyle.facadePalette,nextStyle.surfacePalette,nextStyle.pavingColor].every(hex))fail('invalid visual style');
 if(eq(nextStyle,old.style))return structuredClone(pack);
 const next=sealLayer({...bareLayer(old),style:nextStyle,revision:old.revision+1,previousLayerDigest:old.layerDigest});
 const result=sealPackage({...barePackage(pack),layers:pack.layers.map(l=>l.districtId===districtId?next:l)});
 assertPackage(result);return result;
}
async function requireJSON(read,path){
 const res=await read(path);
 if(!(res instanceof Response)||res.status!==200)fail('A pinned read rejected '+(res?.status??'unavailable'));
 try{return await res.json();}catch{fail('A invalid read response');}
}
// The caller provides a scoped, authorized A transport (loopback fixture or
// owner-provided read); there is no endpoint discovery, token or writes here.
export async function readDistrictVisualLayer(pack,{expectedPackageDigest,districtId,expectedLayerDigest,readA,visible=true}={}){
 assertPackage(pack);
 if(pack.packageDigest!==expectedPackageDigest)fail('stale visual package');
 const l=pack.layers.find(q=>q.districtId===districtId);
 if(!l||l.layerDigest!==expectedLayerDigest)fail('stale district visual layer');
 if(typeof visible!=='boolean'||typeof readA!=='function')fail('explicit A read/visibility required');
 const q=new URLSearchParams({world:'YD',revision:pack.aPin.sourceRevision,manifestDigest:pack.aPin.manifestDigest});
 const index=await requireJSON(readA,'/shadow-map/manifest?'+q+'&districtId='+encodeURIComponent(districtId));
 if(index.schema!=='xl-map-02-shadow-index-v1'||index.scope!=='candidate-admin-index-only'||index.activationEligible!==false||
    index.pin?.sourceRevision!==pack.aPin.sourceRevision||index.pin?.manifestDigest!==pack.aPin.manifestDigest||
    index.selectedCount!==1||index.districtId!==districtId||index.shards?.length!==1||
    index.shards[0].shardId!==l.shardId||index.shards[0].digest!==l.shardDigest||index.shards[0].navRevision!==null)fail('A stale district manifest');
 const payload=await requireJSON(readA,'/shadow-map/shard?'+q+'&shardId='+encodeURIComponent(l.shardId)+'&digest='+l.shardDigest);
 if(payload.shardId!==l.shardId||payload.districtId!==districtId||hash(payload)!==l.shardDigest)fail('A stale district shard');
 return {schema:'xl-map-02-f-visual-layer-read-v1',districtId,visualLayerDigest:l.layerDigest,revision:l.revision,
   aSourcePin:{...pack.aPin,shardId:l.shardId,shardDigest:l.shardDigest},sourceBlocks:structuredClone(l.sourceBlocks),
   retainedDoorIds:structuredClone(l.retainedDoorIds),
   visual:visible?{style:structuredClone(l.style),objects:structuredClone(l.objects),segments:structuredClone(l.segments)}:null,
   sourceGeometryRestored:!visible,activationEligible:false,formalValidationComplete:false};
}

// Build a portable HTML from six freshly read pinned layers; generation
// never caches an A authorization. The HTML only displays offline evidence.
export async function renderPinnedVisualPreview(pack,{a,b=null,readA,expectedPackageDigest,hiddenDistrictIds=[]}={}){
 assertPackage(pack);if(pack.packageDigest!==expectedPackageDigest)fail('stale visual package');
 if(!Array.isArray(hiddenDistrictIds)||hiddenDistrictIds.some(id=>!pack.layers.some(l=>l.districtId===id)))fail('unknown hidden district');
 const original=createVisualLayerPackage({a,b});
 if(!eq(original.aPin,pack.aPin)||pack.layers.some(l=>l.sourceDigest!==original.layers.find(o=>o.districtId===l.districtId)?.sourceDigest))
  fail('visual layer no longer matches original map and owner evidence');
 const data=previewData({a,b});
 for(const d of data.districts){
  const l=pack.layers.find(q=>q.districtId===d.id);
  const read=await readDistrictVisualLayer(pack,{expectedPackageDigest,districtId:d.id,expectedLayerDigest:l.layerDigest,
    readA,visible:!hiddenDistrictIds.includes(d.id)});
  d.pinnedVisualLayer={digest:read.visualLayerDigest,revision:read.revision,visible:!!read.visual};
  if(read.visual){
   d.rolePalette=read.visual.style.facadePalette;
   d.surfacePalette=read.visual.style.surfacePalette;
   d.pavingColor=read.visual.style.pavingColor;
   d.streetSegments.selected=read.visual.segments;
  }
 }
 return renderQinglanInteractive(data);
}
