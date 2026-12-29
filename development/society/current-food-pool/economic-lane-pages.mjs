// Immutable bounded pages for the anonymous candidate rows. This layer
// stores no accounts; private lane publication must bind exact manifestSha
// and source. The district reducer reads only one small verified page per
// active lane, never the nationwide or district-wide row matrix.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {verifyEconomicLaneCandidate} from './economic-lane-candidate.mjs';
export const economicLanePageAuthority=Symbol('private immutable economic lane pages');
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dig=x=>fingerprint(enc.encode(JSON.stringify(x))),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const WIDTH={wage:28,shop:8},CAP=1024,MAX_LANE=65536;
export async function makeEconomicLanePages({candidate:c,source,putPage}={},authority){
 check(authority===economicLanePageAuthority&&typeof putPage==='function'&&await verifyEconomicLaneCandidate(c,source)===true,'private candidate page source');
 const pages={wage:[],shop:[]};
 for(const kind of ['wage','shop']){
  const raw=kind==='wage'?c.wageBytes:c.shopBytes,width=WIDTH[kind],rows=raw.length/width;
  for(let first=0;first<rows;first+=CAP){const count=Math.min(CAP,rows-first),b=raw.subarray(first*width,(first+count)*width),sha=await fingerprint(b);
   check(await putPage({kind,first,count,sha,bytes:b})===true,'anonymous candidate page immutable write');pages[kind].push({first,count,sha,bytes:b.length})}
 }
 // Separate lane state columns, never included in the shared district queue.
 const state={phaseSha:await fingerprint(c.phase),accruedSha:await fingerprint(bytes(c.accrued))};
 const manifest={kind:'anonymous-economic-lane-pages-v1',modelOnly:true,formalWrites:0,meta:c.meta,candidateDigest:c.digest,state,pages};
 return {manifest,manifestSha:await dig(manifest),phase:c.phase,accrued:c.accrued};
}
export async function openVerifiedEconomicLanePages({manifest,manifestSha,expected,authorizeManifest,getPage}={},authority){
 check(authority===economicLanePageAuthority&&manifest?.kind==='anonymous-economic-lane-pages-v1'&&manifest.modelOnly===true&&manifest.formalWrites===0&&H(manifestSha)&&await dig(manifest)===manifestSha&&typeof authorizeManifest==='function'&&await authorizeManifest({manifestSha,manifest})===true&&typeof getPage==='function','private immutable lane manifest');
 const m=manifest.meta;
 check(m?.kind==='anonymous-economic-lane-candidate-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.district===expected.district&&m.openingSha===expected.openingSha&&m.phaseDigest===expected.phaseDigest&&m.phaseParentDigest===expected.phaseParentDigest&&m.phaseSequence===expected.phaseSequence&&(m.segmentIndex??0)===(expected.segmentIndex??0)&&(m.segmentCount??1)===(expected.segmentCount??1)&&m.from===expected.from&&m.through===expected.through&&m.first===expected.first&&m.count===expected.count&&m.sourceSha===expected.sourceSha&&m.count>0&&m.count<=MAX_LANE&&H(manifest.candidateDigest)&&await dig(m)===manifest.candidateDigest&&H(manifest.state.phaseSha)&&H(manifest.state.accruedSha)&&manifest.state.phaseSha===m.columns[0]&&manifest.state.accruedSha===m.columns[1],'immutable lane scope');
 for(const kind of ['wage','shop']){
  const total=kind==='wage'?m.wageEvents:m.shoppingEvents,list=manifest.pages[kind],width=WIDTH[kind];
  check(N(total)&&total<=2*m.count&&Array.isArray(list)&&list.length===Math.ceil(total/CAP),'lane page coverage');
  for(let i=0;i<list.length;i++){const x=list[i],first=i*CAP,count=Math.min(CAP,total-first);check(x.first===first&&x.count===count&&x.bytes===count*width&&H(x.sha),'immutable page metadata')}
 }
 async function *openPages(kind){
  check(kind==='wage'||kind==='shop','unknown lane page cursor');
  for(const p of manifest.pages[kind]){
   const b=await getPage({kind,sha:p.sha,bytes:p.bytes});check(b instanceof Uint8Array&&b.length===p.bytes&&await fingerprint(b)===p.sha,'immutable lane page digest');
   yield b;
  }
 }
 return Object.freeze({meta:m,digest:manifest.candidateDigest,manifestSha,openPages});
}
