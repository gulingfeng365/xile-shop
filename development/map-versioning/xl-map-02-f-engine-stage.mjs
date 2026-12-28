// Shared validation of an actual A selected-district visual snapshot projection.
// No stage operations, storage or geometry generation. Node and actual browser
// supply the same canonical SHA function over the original owner record shape.
// Byte-compatible canonical object encoding from A's original delta contract
// (A owner distinguishes this from F projection JSON byte order).
export function canonicalAObjectEvidence(x){
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonicalAObjectEvidence).join(',')+']';
 if(x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype)return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonicalAObjectEvidence(x[k])).join(',')+'}';
 throw Error('原A候选摘要不支持此数据');
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function validateEngineStageProjection(payload,{source,expected,digest,ownerDigest}={}){
 const {projectionDigest,...body}=payload??{};
 if(typeof digest!=='function'||typeof ownerDigest!=='function'||!isSha(projectionDigest)||await digest(body)!==projectionDigest||
    payload.schema!=='xl-map-02-f-selected-engine-snapshot-v1'||payload.activationEligible!==false||payload.formalRights!==null||
    !source||source.id!==payload.districtId||!expected)throw Error('原A视觉快照投影摘要未核');
 for(const k of ['districtId','reference','snapshotDigest','packageDigest','layerDigest','sourceDigest','aVisualDigest'])if(payload[k]!==expected[k])throw Error('原A视觉快照版本或区不符 '+k);
 if(!isSha(payload.aPhysicalDigest)||!Array.isArray(payload.refs)||new Set(payload.refs.map(r=>r.id)).size!==payload.refs.length||
    payload.refs.some(r=>!isSha(r.digest)||typeof r.id!=='string'||!r.id.startsWith('xl-map-f/'+source.id+'/'))||
    await ownerDigest(payload.refs)!==payload.aVisualDigest)throw Error('原A区视觉ID索引不符');
 const all=new Map([...source.objects,...source.segments].map(o=>[o.id,o]));
 if(payload.refs.some(r=>!all.has(r.id))||!Array.isArray(payload.records))throw Error('原A视觉记录超出原区');
 const current=payload.currentStage,selected=payload.selectedStage;
 if(!same(current,expected.currentStage??null)||!same(selected,expected.selectedStage??null))throw Error('原A当前或选区stage凭证与状态引用不符');
 if(current){if(!payload.durable||!isSha(current.stageId)||!isSha(current.receiptDigest)||!isSha(current.journalPin)||current.journalPin!==expected.journalPin||current.snapshotDigest!==payload.snapshotDigest||
    !isSha(current.rollbackSnapshotDigest))throw Error('原A当前durable stage未核');}
 else if(payload.durable||selected)throw Error('非durable本地源索引不能称stage');
 if(selected&&(!current||selected.districtId!==source.id||!isSha(selected.stageId)||!isSha(selected.receiptDigest)||!isSha(selected.snapshotDigest)))throw Error('原区实际stage未核');
 const status=selected?(payload.refs.length?'durable-selected-visual-stage':'durable-selected-visual-closed'):current?'durable-snapshot-source-index-only':'source-index-no-durable-stage';
 if(payload.status!==status||payload.applied!==(status==='durable-selected-visual-stage')||payload.records.length!==(payload.applied?payload.refs.length:0))throw Error('原A视觉stage范围不清');
 let style=null;const objects=[],segments=[];
 if(payload.applied){
  const refs=new Map(payload.refs.map(r=>[r.id,r.digest]));
  for(const record of payload.records){
   const {objectDigest,geometryDigest,appearanceDigest,...raw}=record,appearance=record.appearance,original=all.get(record.id);
   if(!original||!refs.has(record.id)||refs.get(record.id)!==objectDigest||await ownerDigest(raw)!==objectDigest||
      await ownerDigest(raw.geometry)!==geometryDigest||await ownerDigest(appearance)!==appearanceDigest||record.layer!=='visual'||
      !same(record.districtIds,[source.id])||!same(record.dependencies,[{districtId:source.id,shardDigest:payload.aShardDigest}])||
      record.sourceId!==String(original.blockKey)||raw.geometry.type!=='source-geometry-ref'||raw.geometry.sourceGeometryDigest!==original.geometryDigest||
      appearance.sourceDigest!==payload.sourceDigest||appearance.layerDigest!==payload.layerDigest||record.evidenceDigest!==payload.layerDigest||
      appearance.activationEligible!==false||!same(appearance.object,original))throw Error('原A真实视觉对象记录不符 '+record.id);
   if(!appearance.style||appearance.style.facadePalette?.length!==3||![...appearance.style.facadePalette,appearance.style.surfacePalette,appearance.style.pavingColor].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||style&&!same(style,appearance.style))throw Error('原A区候选样式不一致');style=appearance.style;
   const isSegment=source.segments.some(o=>o.id===record.id);
   if(isSegment){if(original.geometryChanged!==false||original.obstacleAdded!==false||appearance.purpose!=='continuous-visual-strip-no-occupancy')throw Error('非视觉条带禁止渲染');segments.push(original);}
   else if(original.kind==='paving-visual-only'&&original.physicalOccupancyChanged===false&&appearance.purpose==='paint-only-no-occupancy')objects.push(original);
   else if(original.kind==='tree-review-point-not-planted'&&original.formalPlantingEligible===false&&appearance.purpose==='review-symbol-only-not-an-object-placement')objects.push(original);
   else throw Error('非视觉候选禁止渲染');
   refs.delete(record.id);
  }
  if(refs.size||!style)throw Error('原A视觉对象记录不完整');
 }
 return {status,style,applied:payload.applied,source: {...source,objects,segments},recordCount:payload.records.length,indexCount:payload.refs.length};
}
