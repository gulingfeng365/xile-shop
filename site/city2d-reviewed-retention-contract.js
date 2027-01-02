// Pure shape validation of a future OWNER-REVIEWED compact field.
// A validated shape is not an activation credential, callable policy or
// proof of an active owner. Only the existing reviewed owner gate + reader
// may associate it with a verified view after digest verification.
import {across,deep,metre} from './city2d-grid.js';
import {streetX,streetY} from './city2d-rebuild-block.js';
import {streetId} from './city2d-rebuild-streets.js';
import {requirePin,sameRevision,requireId} from './city2d-map-contract.js';
const check=(x,m)=>{if(!x)throw Error(m)},sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),int=Number.isSafeInteger;
const keys=(x,k)=>x&&typeof x==='object'&&Object.keys(x).length===k.length&&k.every(i=>Object.hasOwn(x,i));
const inside=(i,j)=>int(i)&&int(j)&&i>=0&&j>=0&&i<across&&j<deep;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const rect=p=>Array.isArray(p)&&p.length===4&&p.every(Number.isFinite)&&p[2]>0&&p[3]>0;
const pair=([i,j,a])=>[[i,j],[i+1-a,j+a]],pk=p=>p.join('/');
const validEdge=e=>Array.isArray(e)&&e.length===3&&[0,1].includes(e[2])&&pair(e).every(p=>inside(...p));
const edgeAt=(i,j,k)=>[i-(k===2?1:0),j-(k===3?1:0),k%2];
const unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
const canonical=s=>{try{const v=JSON.parse(s);return JSON.stringify(v)===s?v:null;}catch{return null;}};
const parsedNode=s=>{if(typeof s!=='string'||!/^\d+\/\d+\/-?1\/-?1$/.test(s))return null;const a=s.split('/').map(Number);return inside(a[0],a[1])&&pk(a)===s?a:null;};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function setEqual(a,b){return a.size===b.size&&[...a].every(x=>b.has(x));}
function fullPin(a,b){try{return sameRevision(requirePin(a),requirePin(b));}catch{return false;}}
export const RETENTION_FIELD='originalStreetRetentionCompact';
export function reviewedRetentionDescriptor(manifest,pin,configured){
 check(!Object.hasOwn(manifest,RETENTION_FIELD),'compact descriptor must be inside reviewed amendment');
 if(!manifest.amendment||!Object.hasOwn(manifest.amendment,RETENTION_FIELD))return null;
 const d=manifest.amendment[RETENTION_FIELD];
 check(configured&&fullPin(pin,configured.pin)&&keys(d,['format','originalPin','candidateInventorySHA','fullCertificatePackageSHA','compactPackageSHA','districts'])&&
  d.format==='xl-original-street-retention-owner-reviewed-v1'&&fullPin(d.originalPin,configured.originalPin)&&fullPin(d.originalPin,manifest.amendment.parent)&&
  [d.candidateInventorySHA,d.fullCertificatePackageSHA,d.compactPackageSHA].every(sha)&&Array.isArray(d.districts)&&d.districts.length>0&&d.districts.length<=296,
  'unreviewed compact street retention descriptor');
 const refs=new Map(manifest.districts.map(r=>[r.id,r])),rows=new Map();
 for(const r of d.districts){
  check(keys(r,['id','originalDistrictDigest','baseDigest','compactMaskDigest','fullCertificateDigest','fullDistrictDigest'])&&
    typeof r.id==='string'&&refs.has(r.id)&&!rows.has(r.id)&&refs.get(r.id).digest===r.fullDistrictDigest&&
    [r.originalDistrictDigest,r.baseDigest,r.compactMaskDigest,r.fullCertificateDigest,r.fullDistrictDigest].every(sha)&&r.baseDigest!==r.fullDistrictDigest,
    'invalid reviewed compact district descriptor');
  rows.set(r.id,r);
 }
 return {descriptor:d,rows};
}
export function reviewedCompactMask(raw,ref,row,originalPin){
 const m=raw[RETENTION_FIELD];
 check(!Object.hasOwn(raw,'originalStreetRetention'),'unsigned full original street proof is not runtime data');
 if(!row){check(!Object.hasOwn(raw,RETENTION_FIELD),'unreviewed compact street field');return null;}
 // The source-only #2585 draft format/activation labels are rejected.
 check(keys(m,['format','district','originalPin','originalDistrictDigest','candidateBaseDigest','fullCertificateDigest','policyDigest','targets','affectedEdges','touchedJunctions','allowedDirectedWalkKeys','priorSameSideNativePaths'])&&
   m.format==='xl-original-street-compact-mask-owner-reviewed-v1'&&m.district===ref.id&&row.id===ref.id&&
   fullPin(m.originalPin,originalPin)&&m.originalDistrictDigest===row.originalDistrictDigest&&m.candidateBaseDigest===row.baseDigest&&
   m.fullCertificateDigest===row.fullCertificateDigest&&sha(m.policyDigest),'unsigned or mismatched compact street field');
 check(Array.isArray(m.targets)&&m.targets.length>0&&m.targets.length<=1000&&Array.isArray(m.affectedEdges)&&m.affectedEdges.length<=4000&&
   Array.isArray(m.touchedJunctions)&&m.touchedJunctions.length<=2000&&unique(m.allowedDirectedWalkKeys)&&m.allowedDirectedWalkKeys.length<=65536&&
   Array.isArray(m.priorSameSideNativePaths)&&m.priorSameSideNativePaths.length<=32768,'unbounded compact street field');
 const wanted=new Map(),touched=new Set(),expectedEdges=new Set(),affected=new Set();
 for(const t of m.targets){
  check(Array.isArray(t)&&t.length===2&&validEdge(t[1])&&streetId(...t[1])===t[0]&&!wanted.has(t[0]),'bad original compact target');
  wanted.set(t[0],t[1]);for(const p of pair(t[1]))touched.add(pk(p));
 }
 const actualTouched=new Set();
 for(const p of m.touchedJunctions){check(Array.isArray(p)&&p.length===2&&inside(...p)&&!actualTouched.has(pk(p)),'bad compact junction');actualTouched.add(pk(p));for(let k=0;k<4;k++){const e=edgeAt(...p,k);if(validEdge(e))expectedEdges.add(streetId(...e));}}
 check(setEqual(touched,actualTouched),'compact junction scope differs');
 for(const a of m.affectedEdges){
  check(Array.isArray(a)&&a.length===7&&validEdge(a[1])&&streetId(...a[1])===a[0]&&!affected.has(a[0])&&typeof a[2]==='boolean'&&typeof a[3]==='boolean'&&a[3]===wanted.has(a[0])&&
    (!a[3]||a[2]&&same(a[1],wanted.get(a[0])))&&unique(a[4])&&a[4].length<=2&&unique(a[5])&&a[5].length<=6&&
    (a[3]?Array.isArray(a[6])&&a[6].length<=64&&a[6].every(x=>typeof x==='string'&&x.length<=128):a[6]===null)&&
    (a[2]||!a[4].length&&!a[5].length),'bad compact arm');
  for(const k of a[4])check(rect(canonical(k)),'bad compact original crossing');
  for(const k of a[5]){const t=canonical(k);check(Array.isArray(t)&&t.length===3&&typeof t[0]==='string'&&t[0].startsWith('street/')&&['straight','left','right'].includes(t[1])&&['forward','reverse'].includes(t[2]),'bad compact original turn');}
  affected.add(a[0]);
 }
 check(setEqual(expectedEdges,affected),'compact affected arm scope differs');
 function walkKey(k){const a=canonical(k);if(!Array.isArray(a)||a.length!==3||typeof a[2]!=='string')return null;const x=parsedNode(a[0]),y=parsedNode(a[1]);try{requireId(a[2]);}catch{return null;}if(!x||!y||!touched.has(pk(x.slice(0,2)))&&!touched.has(pk(y.slice(0,2))))return null;return [x,y,a[2]];}
 const walks=new Set(m.allowedDirectedWalkKeys),paths=new Set();
 for(const k of walks)check(walkKey(k),'bad directed original walk key');
 for(const [k,p] of m.priorSameSideNativePaths){
  const w=walkKey(k);check(w&&walks.has(k)&&!paths.has(k)&&Array.isArray(p)&&p.length>=2&&p.length<=4096&&p.every(point),'bad original side path');
  const [a,b,id]=w,dx=b[0]-a[0],dy=b[1]-a[1],axis=dx?0:1,side=axis?2:3;
  check(Math.abs(dx)+Math.abs(dy)===1&&a[side]===b[side]&&streetId(Math.min(a[0],b[0]),Math.min(a[1],b[1]),axis)===id,'non-original same-side restored path');
  paths.add(k);
 }
 return m;
}

// Deterministic public invalidation only; never grants a street or reads
// any owner/private state. Includes every affected arm and original seam.
export function reviewedRetentionInvalidations(mask){
 const changes=[];
 for(const [id,e] of mask.affectedEdges){
   const [a,b]=pair(e),x=streetX(a[0]),y=streetY(a[1]),u=streetX(b[0]),v=streetY(b[1]),pad=12*metre;
   const bounds=[Math.min(x,u)-pad,Math.min(y,v)-pad,Math.abs(x-u)+2*pad,Math.abs(y-v)+2*pad];
   const side={district:mask.district,bounds,plots:[],streets:[id],dependencies:[]};
   changes.push({kind:'street',id,layer:'streets',before:{...side,bounds:[...bounds],plots:[],streets:[id],dependencies:[]},after:{...side,bounds:[...bounds],plots:[],streets:[id],dependencies:[]}});
 }
 return changes;
}
