// Dormant source compiler for future signed river ownership. No signer,
// map writer, runtime import or production capability. A shape-valid owner
// reference is evidence only and is never accepted as a live authority.
const FORMAT='river-reach-width-profile-v1', STEP=12, METRE=24, EPS=1e-5;
export const categories=Object.freeze(['minor-artificial-canal','local-tributary','major-urban-reach','major-lower-reach']);
const ck=(v,m)=>{if(!v)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s),point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),rect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const key=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join(',')===k.slice().sort().join(',');
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(a,k)=>a.map(v=>v*k);
const length=a=>Math.hypot(...a),near=(a,b)=>length(sub(a,b))<EPS;
const intersect=(a,b)=>{const x=Math.max(a[0],b[0]),y=Math.max(a[1],b[1]),u=Math.min(a[0]+a[2],b[0]+b[2]),v=Math.min(a[1]+a[3],b[1]+b[3]);return u>x&&v>y?[x,y,u-x,v-y]:null};
function halfplane(poly,axis,limit,high){
 const out=[],inside=p=>high?p[axis]<=limit:p[axis]>=limit;
 for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],pa=inside(a),pb=inside(b);
  if(pa)out.push(a);if(pa!==pb){const s=(limit-a[axis])/(b[axis]-a[axis]);const q=add(a,mul(sub(b,a),s));q[axis]=limit;out.push(q)}
 }return out;
}
const envelope=poly=>{const [x,y]=[0,1].map(i=>Math.min(...poly.map(p=>p[i]))),[u,v]=[0,1].map(i=>Math.max(...poly.map(p=>p[i])));return [x,y,u-x,v-y]};
function clipSegment(a,b,r,radius=0){
 let lo=0,hi=1;const delta=sub(b,a);
 for(let i=0;i<2;i++){
  const min=r[i]-radius,max=r[i]+r[i+2]+radius;
  if(!delta[i]){if(a[i]<min||a[i]>max)return false;continue}
  const t=(min-a[i])/delta[i],u=(max-a[i])/delta[i];lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)return false;
 }return true;
}
function crossSections(record,source){
 ck(record?.format===FORMAT&&['planning-preview-not-signed','owner-survey-reference'].includes(record.status),'unrecognized river reach record');
 ck(key(record,['format','status','profileId','category','scope','source','sections','bankPerSideM','ownerReceiptDigest','boundary','bridgeSurvey','formalWriteAuthorized','mayActivate']),'invalid reach record fields');
 ck(record.formalWriteAuthorized===false&&record.mayActivate===false,'preview cannot activate');
 ck(typeof record.profileId==='string'&&record.profileId.length>0&&record.profileId.length<=160&&categories.includes(record.category),'invalid reach identity/class');
 ck(key(record.scope,['revision','manifestDigest','district','coordinateFrame','unitsPerMetre'])&&same(record.scope,source.scope)&&record.scope.coordinateFrame==='XL-KM-SE-1'&&record.scope.unitsPerMetre===METRE,'wrong predecessor scope');
 const s=record.source;ck(key(s,['hydrologyGitBlob','riverId','segmentIndex','channel'])&&s.hydrologyGitBlob===source.hydrologyGitBlob&&/^[a-f0-9]{40}$/.test(s.hydrologyGitBlob)&&typeof s.riverId==='string'&&Number.isSafeInteger(s.segmentIndex)&&s.segmentIndex>=0,'wrong hydrology reference');
 ck(Array.isArray(s.channel)&&s.channel.length===2&&s.channel.every(point),'invalid axis');
 const river=source.hydrology.rivers.find(a=>a.id===s.riverId);
 ck(river&&river.path[s.segmentIndex+1]&&same(s.channel,river.path.slice(s.segmentIndex,s.segmentIndex+2).map(p=>p.slice(0,2).map(v=>v*(1000*METRE)))),'channel differs from exact original source segment');
 ck(record.status==='planning-preview-not-signed'?record.ownerReceiptDigest===null:digest(record.ownerReceiptDigest),'owner reference is missing/contradictory');
 ck(key(record.boundary,['start','end'])&&record.boundary.start==='preview-only-no-connection'&&record.boundary.end==='preview-only-no-connection','no reviewed reach endpoint/confluence join');
 ck(Number.isFinite(record.bankPerSideM)&&record.bankPerSideM>=0&&record.bankPerSideM<=200,'invalid explicit planning margin');
 const [a,b]=s.channel,span=length(sub(b,a)),t=mul(sub(b,a),1/span),n=[-t[1],t[0]];
 ck(span>0,'empty source axis');
 ck(Array.isArray(record.sections)&&record.sections.length>=2&&record.sections.length<=2048,'invalid bank sections');
 let last=-1;
 for(const c of record.sections){
  ck(key(c,['chainageM','leftBank','rightBank','widthM'])&&Number.isFinite(c.chainageM)&&c.chainageM>=0&&c.chainageM<=span/METRE&&c.chainageM>last&&point(c.leftBank)&&point(c.rightBank)&&Number.isFinite(c.widthM)&&c.widthM>=.5&&c.widthM<=1000,'invalid measured cross-section');
  // Typed width is explicit and derived from the exact original centerline.
  // Category ranges are planning guidance, never a default width.
  const center=add(a,mul(t,c.chainageM*METRE)),half=c.widthM*METRE/2;
  ck(near(c.leftBank,add(center,mul(n,half)))&&near(c.rightBank,add(center,mul(n,-half))),'bank coordinates do not match measured width/original axis/normal');
  last=c.chainageM;
 }
 // No production admission based on a string receipt or arbitrary polygons.
 const bq=record.bridgeSurvey;
 ck(key(bq,['authorityVerified','roadEdges','parallelDeadEnd','constructionReceipt'])&&bq.authorityVerified===false&&bq.constructionReceipt===null&&Array.isArray(bq.roadEdges)&&bq.roadEdges.length<=128&&bq.roadEdges.every(e=>Array.isArray(e)&&e.length===3&&e.slice(0,2).every(Number.isSafeInteger)&&[0,1].includes(e[2])),'bridge authority not available');
 ck(bq.parallelDeadEnd===null||Array.isArray(bq.parallelDeadEnd)&&bq.parallelDeadEnd.length===3&&bq.parallelDeadEnd.slice(0,2).every(Number.isSafeInteger)&&[0,1].includes(bq.parallelDeadEnd[2]),'invalid parallel stub');
 return {a,b,t,n,span};
}
export function compileRiverReachPreview(value,source){
 const record=structuredClone(value),{a,b,t,n}=crossSections(record,source),sections=record.sections;
 const axis=Math.abs(t[0])>=Math.abs(t[1])?0:1;
 function polys(bank=0){return sections.slice(1).map((q,i)=>{
  const p=sections[i],l=c=>add(c.leftBank,mul(n,bank*METRE)),r=c=>add(c.rightBank,mul(n,-bank*METRE));return [l(p),l(q),r(q),r(p)];
 })}
 const wetPolys=polys(),reservePolys=polys(record.bankPerSideM);
 const envelopes=wetPolys.map(envelope);
 // All slabs use the same absolute world 12u grid. Clip polygon against the
 // entire common slab BEFORE bounding box and tile clipping. A neighbour
 // therefore receives the same wet band at every world tile seam.
 function bands(bounds){
  ck(rect(bounds)&&bounds[2]<=240000&&bounds[3]<=240000,'unbounded/invalid preview extent');
  const out=[],seen=new Set();
  for(let i=0;i<wetPolys.length;i++){
   const overlap=intersect(bounds,envelopes[i]);if(!overlap)continue;
   const min=overlap[axis],max=min+overlap[axis+2];
   for(let k=Math.floor(min/STEP)*STEP;k<max;k+=STEP){
    let p=halfplane(wetPolys[i],axis,k,false);p=halfplane(p,axis,k+STEP,true);
    if(p.length<3)continue;const b=intersect(envelope(p),bounds);
    if(!b)continue;const key=b.join(',');if(!seen.has(key)){seen.add(key);out.push(b)}
   }
  }
  return out;
 }
 function widthAt(chainage){
  if(!Number.isFinite(chainage)||chainage<sections[0].chainageM||chainage>sections.at(-1).chainageM)return null;
  for(let i=1;i<sections.length;i++)if(chainage<=sections[i].chainageM){
   const u=sections[i-1],v=sections[i],f=(chainage-u.chainageM)/(v.chainageM-u.chainageM);
   return u.widthM+(v.widthM-u.widthM)*f;
  }return null;
 }
 function measure(p){
  ck(point(p),'invalid world point');const c=dot(sub(p,a),t)/METRE,N=dot(sub(p,a),n)/METRE,w=widthAt(c);
  return {chainageM:c,normalM:N,widthM:w,wet:w===null?null:Math.abs(N)<=w/2,withinBankMargin:w===null?null:Math.abs(N)<=w/2+record.bankPerSideM};
 }
 function waterHits(a,b,radius=0){
  ck(point(a)&&point(b)&&Number.isFinite(radius)&&radius>=0&&radius<=1440,'invalid sweep');
  // Positive epsilon ensures point and perfectly horizontal/vertical queries
  // still have a nonzero bounding rectangle. Existing native clear remains
  // independently required; conservative rectangles never grant traversal.
  const x=Math.min(a[0],b[0])-radius-EPS,y=Math.min(a[1],b[1])-radius-EPS,w=Math.abs(b[0]-a[0])+2*radius+2*EPS,h=Math.abs(b[1]-a[1])+2*radius+2*EPS;
  return bands([x,y,w,h]).some(r=>clipSegment(a,b,r,radius));
 }
 function previewSurface(bounds,old=null){
  const wet=bands(bounds);
  // NO new bridge subtraction without actual independent owner receipt.
  // Preserve existing geometry as evidence and add conservative wet veto;
  // this does not imply a dry proposed deck or ordinary road usability.
  return freeze({previewOnly:true,oldSurface:old?structuredClone(old):null,proposedWet:wet,proposedSolids:wet.map(r=>r.slice()),proposedDecks:[],proposedRails:[],formalWriteAuthorized:false,mayActivate:false});
 }
 function screenAdditionalWater(a,b,radius,oldClear){
  ck(typeof oldClear==='boolean','native clear decision required');
  return oldClear&&!waterHits(a,b,radius);
 }
 return Object.freeze({record:freeze(record),wetPolygons:freeze(wetPolys),reservePolygons:freeze(reservePolys),widthAt,measure,bands,waterHits,previewSurface,screenAdditionalWater,actualOwnerVerified:false,mayActivate:false});
}
// This is the only current runtime seam: retain the exact native instance,
// including every old fallback, wet mask, bridge, road and collision guard.
// A raw shape/receipt string, signed-looking object, or test fixture cannot
// enable this dormant compiler. Future genuine immutable map authority is
// not implemented, so even a supplied reference is never admitted.
export function resolveRiverReachNative(legacy,unverifiedReachInput){
 ck(legacy&&typeof legacy==='object','original native owner required');
 return Object.freeze({surfaceOwner:legacy,reachActive:false,reason:unverifiedReachInput==null?'legacy-exact-no-new-reach':'legacy-exact-reach-authority-unavailable'});
}
// Bridge group centerline screening only; a geometry result is not a
// reviewed deck/land/traffic receipt and never subtracts wet rectangles.
export function surveyBridgeAlignment(compiled,raw,streetX,streetY){
 const record=compiled.record;
 const data=raw.footways?.bridges??[],roads=raw.footways?.roads??[],eq=(a,b)=>same(a,b);
 const ids=record.bridgeSurvey.roadEdges,edges=[];
 for(const e of ids){
  ck(roads.some(q=>eq(q,e))&&data.some(q=>eq(q.edge,e)&&eq(q.channel,record.source.channel)),'bridge edge not on original source axis');
  const [i,j,axis]=e;edges.push({edge:e,from:[streetX(i),streetY(j)],to:[streetX(i+1-axis),streetY(j+axis)]});
 }
 for(let i=1;i<edges.length;i++)ck(eq(edges[i-1].to,edges[i].from),'bridge group is not contiguous in source order');
 const points=edges.length?[edges[0].from,...edges.map(r=>r.to)]:[];
 const measures=points.map(compiled.measure),ends=[measures[0],measures.at(-1)];
 const oppositeDryBanks=ends.every(v=>v&&v.withinBankMargin===false)&&Math.sign(ends[0].normalM)!==Math.sign(ends[1].normalM);
 const stub=record.bridgeSurvey.parallelDeadEnd;
 let parallel=null;
 if(stub){ck(roads.some(q=>eq(q,stub))&&data.some(q=>eq(q.edge,stub)&&eq(q.channel,record.source.channel)),'parallel edge not original');
  const [i,j,axis]=stub;parallel={edge:stub,from:compiled.measure([streetX(i),streetY(j)]),to:compiled.measure([streetX(i+1-axis),streetY(j+axis)])};
 }
 return freeze({edges,measures,oppositeDryBanks,parallel,geometryOnly:true,constructionReceipt:null,actualOwnerVerified:false,mayActivate:false,wetSubtractionAuthorized:false});
}
