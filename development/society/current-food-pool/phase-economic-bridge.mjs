// Read-only bridge from actually sealed anonymous wide-v1 phase target to a
// separate economic model window. No R2 mutation, queue, formal clock or ledger.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const phaseEconomicBridgeAuthority=Symbol('trusted private sealed phase economic bridge');
const MANIFEST='14a52b8fcea05c90ed7c5f77304d81d873c48381b4f79e1aab7601a84435dcfd';
const CLOSURE='0e23f5cd78e64744f28455a34177fe66b1cef8e58516b9cd97fad6e4dc9f7aeb';
const ANCHOR=['national-initial-world.formal.v2',1802479753842,6590,1805043030409];
const PREFIX='current-phase-v3/'+MANIFEST+'/wide-v1/seals/';
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),D=x=>typeof x==='string'&&/^YD-[A-Z0-9-]{3,40}$/.test(x),MAX=4*3600000,WIDE=65536;
const enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),hash=async x=>fingerprint(enc.encode(JSON.stringify(x)));
const check=(x,t)=>{if(!x)throw Error(t)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),sum=a=>a.reduce((x,y)=>x+y,0);
function counts(a,pop){return Array.isArray(a)&&a.length===12&&a.every(N)&&sum(a)===pop}
function manifestValid(m){
 return m?.manifestHash===MANIFEST&&m.kind==='national-current-model-opening-manifest-v1'&&m.complete===true&&m.modelOnly===true&&m.formalWrites===0&&m.executedEvents===0&&m.priorHistoryReplayed===false&&m.activationReady===false&&same(m.anchor,ANCHOR)&&m.totals?.population===25000000&&m.entries?.length===296;
}
function modelClock(c,target){return c?.ok===true&&c.source==='authoritative-anonymous-model-elapsed-v1'&&c.epochId===ANCHOR[0]&&c.epochAt===ANCHOR[1]&&N(c.elapsedWorldMs)&&target<=c.epochAt+c.elapsedWorldMs&&N(c.clockRevision)&&N(c.motionMs)&&c.paused===false&&[1.5,50].includes(c.rate)&&c.authorizesPay===false&&c.clockWrites===0&&c.formalWrites===0}
async function readObject(read,key,max){const b=await read(key,max);check(b instanceof Uint8Array&&b.length>0&&b.length<=max,'sealed phase object missing or oversized');return b}
const initialPrevious=()=>({phaseSequence:0,phaseDigest:MANIFEST,through:ANCHOR[3]});
export async function createSealedPhaseEconomicBridge({openingManifest,readPhaseObject,readModelClock,approvedScope,enabled}={},authority){
 check(authority===phaseEconomicBridgeAuthority&&manifestValid(openingManifest)&&typeof readPhaseObject==='function'&&typeof readModelClock==='function'&&typeof enabled==='function'&&enabled(),'private model bridge');
 const {manifestHash,...body}=openingManifest;check(await hash(body)===manifestHash,'opening manifest digest');
 // Explicit cap AND immutable reference list: current phase head or future
 // planned target never automatically expands authorized economic coverage.
 check(approvedScope?.modelOnly===true&&approvedScope.formalWrites===0&&approvedScope.authorizesPay===false&&approvedScope.manifestHash===MANIFEST&&approvedScope.openingClosureHash===CLOSURE&&N(approvedScope.capWorldMs)&&approvedScope.capWorldMs>=ANCHOR[3]&&Array.isArray(approvedScope.sealedReferences)&&approvedScope.sealedReferences.length>0&&approvedScope.sealedReferences.length<=96,'explicit sealed economic scope');
 const refs=new Map();for(const t of approvedScope.sealedReferences){check(N(t.sequence)&&t.sequence>0&&N(t.target)&&t.target>ANCHOR[3]&&t.target<=approvedScope.capWorldMs&&H(t.digest)&&!refs.has(t.sequence),'sealed target approval');refs.set(t.sequence,Object.freeze({...t}))}
 const rows=new Map();for(const e of openingManifest.entries){check(D(e.district)&&N(e.people)&&e.people>0&&H(e.sha)&&!rows.has(e.district),'opening district roster');rows.set(e.district,{...e})}
 check(rows.size===296&&sum([...rows.values()].map(x=>x.people))===25000000,'opening roster');
 let cached=null;const windows=new WeakMap(),tickets=new WeakMap();
 async function window({sequence,target,digest,previous=initialPrevious()}={}){
  check(enabled()&&N(sequence)&&N(target)&&H(digest)&&N(previous.phaseSequence)&&H(previous.phaseDigest)&&N(previous.through),'invalid model phase reference');
  const ref=refs.get(sequence);check(ref&&ref.target===target&&ref.digest===digest,'target not explicitly sealed and approved');
  check(target<=approvedScope.capWorldMs&&sequence===previous.phaseSequence+1&&target>previous.through&&target-previous.through<=MAX,'phase/economic window must be next bounded elapsed segment');
  if(previous.phaseSequence===0)check(same(previous,initialPrevious()),'must start at exact opening, not historical replay');
  if(previous.phaseSequence>0){const prev=refs.get(previous.phaseSequence);check(prev&&prev.target===previous.through&&prev.digest===previous.phaseDigest,'previous approved sealed parent')}
  check(modelClock(await readModelClock(),target),'authoritative elapsed clock cap');
  const old=cached?.sequence===sequence&&cached.digest===digest?cached:null;let n=old?.n,dir=old?.dir;
  if(!old){
   const raw=await readObject(readPhaseObject,PREFIX+target+'/national/'+digest+'.json',1048576);check(await fingerprint(raw)===digest,'national phase seal digest');
   n=JSON.parse(dec.decode(raw));check(n.kind==='anonymous-current-national-seal-v3'&&n.manifestHash===MANIFEST&&n.sequence===sequence&&n.target===target&&n.parent===previous.phaseDigest&&n.population===25000000&&counts(n.counts,25000000)&&n.modelOnly===true&&n.formalWrites===0&&n.financialEvents===0&&Array.isArray(n.districts)&&n.districts.length===296,'national phase seal proof');
   dir=new Map();for(const [district,sha] of n.districts){check(rows.has(district)&&H(sha)&&!dir.has(district),'national district proof');dir.set(district,sha)}
   cached={sequence,digest,n,dir};
  }else check(n.parent===previous.phaseDigest,'cached parent mismatch');
  const ticket=Object.freeze({modelOnly:true,formalWrites:0,authorizesPay:false,openingManifestHash:MANIFEST,openingClosureHash:CLOSURE,phaseSequence:sequence,phaseDigest:digest,phaseParentDigest:previous.phaseDigest,from:previous.through,through:target,population:25000000,counts:Object.freeze([...n.counts])});
  windows.set(ticket,dir);return ticket;
 }
 async function district(w,d){
  const dir=windows.get(w);check(enabled()&&dir&&windows.has(w)&&rows.has(d),'private window ticket');
  const expected=dir.get(d),raw=await readObject(readPhaseObject,PREFIX+w.through+'/'+d+'/'+expected+'.json',1048576);
  check(await fingerprint(raw)===expected,'district phase seal digest');
  const x=JSON.parse(dec.decode(raw)),row=rows.get(d);
  check(x.kind==='anonymous-current-district-seal-v3'&&x.manifestHash===MANIFEST&&x.district===d&&x.target===w.through&&x.population===row.people&&counts(x.counts,row.people)&&x.modelOnly===true&&x.formalWrites===0&&x.financialEvents===0&&Array.isArray(x.lanes)&&x.lanes.length===Math.ceil(row.people/WIDE),'district phase seal proof');
  check(x.lanes.every(([f,n,s,digest],i)=>f===WIDE*i&&n===Math.min(WIDE,row.people-f)&&N(s)&&s>0&&H(digest)),'sealed wide lane coverage');
  const t=Object.freeze({modelOnly:true,formalWrites:0,authorizesPay:false,openingManifestHash:MANIFEST,openingSha:row.sha,district:d,phaseSequence:w.phaseSequence,phaseDigest:w.phaseDigest,phaseParentDigest:w.phaseParentDigest,districtSealDigest:expected,from:w.from,through:w.through,counts:Object.freeze([...x.counts]),population:x.population});
  tickets.set(t,w);return t;
 }
 async function confirmEconomicStage({ticket:t,receipt:r,checkpoint}={}){
  const w=tickets.get(t);check(enabled()&&w&&checkpoint?.bytes instanceof Uint8Array&&H(checkpoint.sha)&&await fingerprint(checkpoint.bytes)===checkpoint.sha,'private stage proof');
  check(r?.ok===true&&r.modelOnly===true&&r.formalWrites===0&&r.authorizesPay===false&&r.actualWages===null&&r.actualPurchases===null&&r.actualRent===null&&r.district===t.district&&r.openingSha===t.openingSha&&r.from===t.from&&r.through===t.through&&H(r.digest)&&r.wageNumeratorDenominator===4*3600000&&checkpoint.stateDigest===r.digest,'economic stage scope');
  const raw=checkpoint.bytes,d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),n=d.getUint32(0,true),base=Math.ceil((4+n)/8)*8,meta=JSON.parse(dec.decode(raw.subarray(4,4+n))),row=rows.get(t.district);
  // Frame known from exact opening dimensions: cash, funds, phase, experience,
  // accrued. Funds length is inferred from total byte shape, not an asset registry.
  const p=row.people,h=row.households,other=raw.length-base-8*h-10*p;
  check(n>0&&n<=raw.length&&N(other)&&other%8===0&&other>0&&meta.kind==='anonymous-current-economic-checkpoint-v3'&&meta.stateDigest===r.digest&&meta.sequence===r.sequence&&meta.through===r.through&&meta.openingSha===t.openingSha&&meta.district===t.district&&meta.wageNumeratorDenominator===4*3600000&&meta.last?.modelOnly===true&&meta.last?.formalWrites===0,'economic checkpoint metadata');
  const phase=raw.subarray(base+8*h+other,base+8*h+other+p),actual=new Array(12).fill(0);
  for(const z of phase){check(z<12,'economic phase value');actual[z]++}
  check(same(actual,t.counts),'economic phase counts disagree with sealed parent');
  check(enabled()&&modelClock(await readModelClock(),t.through),'phase cap changed before economic publication');
  return Object.freeze({modelOnly:true,formalWrites:0,authorizesPay:false,phaseSequence:t.phaseSequence,phaseDigest:t.phaseDigest,phaseParentDigest:t.phaseParentDigest,districtSealDigest:t.districtSealDigest,through:t.through,from:t.from,economicStateDigest:r.digest,economicFrameSha:checkpoint.sha,phaseCounts:actual,phaseCountsVerified:true,perActorPhaseFrameVerified:false});
 }
 return Object.freeze({window,district,confirmEconomicStage,initialPrevious});
}

// Adapter consumed only by the independent compact economic archive. The
// exact immutable authorized phase reference is chosen by a private coordinator,
// never a public request/estimated current head. Previous economic head stores
// phase proof in its same immutable compact envelope and CAS.
export function createPhaseBoundPublication({bridge,approvedRef}={},authority){
 check(authority===phaseEconomicBridgeAuthority&&typeof bridge?.window==='function'&&typeof bridge?.district==='function'&&typeof bridge?.confirmEconomicStage==='function'&&N(approvedRef?.sequence)&&N(approvedRef?.target)&&H(approvedRef?.digest),'private phase publication');
 const ref=Object.freeze({...approvedRef});let cached=null;
 async function prepare({priorHead,district,through}){
  check(through===ref.target,'bound economic window target');
  const p=priorHead?.phaseProof;
  if(priorHead)check(p?.modelOnly===true&&p.formalWrites===0&&p.phaseCountsVerified===true&&p.economicStateDigest===priorHead.stateDigest&&p.through===priorHead.through&&H(p.phaseDigest)&&N(p.phaseSequence),'previous economic phase proof');
  const previous=p?{phaseSequence:p.phaseSequence,phaseDigest:p.phaseDigest,through:p.through}:bridge.initialPrevious();
  const k=JSON.stringify(previous);
  if(!cached||cached.key!==k)cached={key:k,window:await bridge.window({...ref,previous})};
  return bridge.district(cached.window,district);
 }
 async function confirm({ticket,receipt,checkpoint}){return bridge.confirmEconomicStage({ticket,receipt,checkpoint})}
 async function replayAllowed({head,district,through}){
  const p=head?.phaseProof;return through===ref.target&&head?.district===district&&head.through===through&&p?.through===through&&p.phaseDigest===ref.digest&&p.phaseSequence===ref.sequence&&p.modelOnly===true&&p.formalWrites===0&&p.authorizesPay===false&&p.phaseCountsVerified===true&&p.economicStateDigest===head.stateDigest&&H(head.phaseEnvelopeSha);
 }
 return Object.freeze({prepare,confirm,replayAllowed});
}
