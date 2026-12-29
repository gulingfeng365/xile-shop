// Bounded anonymous economic candidate lane. Uses the original verified phase
// descriptor and model post/household columns; this step never touches balances,
// stock, formal identities or a district head. A single district owner must
// decide all shared-account competitions in canonical time/actor order.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
import {decodeDescriptor} from '../current-national-model-baseline/current-phase-plan-cache.mjs';
export const economicLaneAuthority=Symbol('private verified anonymous economic lane source');
const DAY=86400000,MIN=60000,SHIFT=240*MIN,MAX=4*3600000,LANE=65536;
const N=x=>Number.isSafeInteger(x)&&x>=0,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),check=(x,t)=>{if(!x)throw Error(t)};
const enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength),dig=x=>fingerprint(enc.encode(JSON.stringify(x)));
const date=(t,e)=>Math.floor((t-e)/DAY)+1,minute=(t,e)=>Math.floor(((t-e)%DAY)/MIN);
const cmp=(a,b)=>a[0]-b[0]||a[1]-b[1];
// Economic descriptor built exclusively from exact full opening verifier;
// compressed phase descriptor is separate, not modified.
export async function buildEconomicLaneDescriptor({verifiedOpening:v,book,wage,first,count}={},authority){
 check(authority===economicLaneAuthority&&v?.verified===true&&H(v.openingSha)&&typeof v.descriptor==='function'&&typeof wage==='function'&&N(first)&&first%LANE===0&&N(count)&&count>0&&count<=LANE&&first+count<=v.header.population&&count===Math.min(LANE,v.header.population-first),'verified lane source');
 const h=v.header,phaseRaw=v.descriptor(first,count),phaseSha=await fingerprint(phaseRaw),raw=v.openingColumns,base=Math.ceil((4+new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true))/8)*8;
 const [p,hc,j,e,u]=h.fields,postOff=base+p[3]+hc[3],expOff=postOff+j[3],dv=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 const meta={kind:'anonymous-current-economic-lane-source-v1',modelOnly:true,formalWrites:0,openingSha:v.openingSha,staticProof:h.staticProof,phaseSha,district:h.district,first,count,population:h.population,households:h.households,units:u[2],anchor:h.anchor};
 const header=enc.encode(JSON.stringify(meta)),start=Math.ceil((4+header.length)/8)*8,out=new Uint8Array(start+count*14),d=new DataView(out.buffer);d.setUint32(0,header.length,true);out.set(header,4);
 let home=0;while(book.families[home+1]<=first)home++;
 for(let i=first;i<first+count;i++){
  while(book.families[home+1]<=i)home++;
  const at=start+(i-first)*14,rank=book.assignment[i],unit=rank<0?0xffffffff:book.unit[rank],rate=rank<0?0:wage(book,rank),sector=rank<0?255:book.sector[rank];
  check(home<h.households&&book.families[home]<=i&&i<book.families[home+1]&&N(rate)&&rate<=100000&&(rank<0||rate>0&&N(unit)&&unit<u[2]&&dv.getUint32(postOff+4*rank,true)===i+1)&&N(sector)&&sector<=255,'lane economic source');
  d.setUint32(at,home,true);d.setUint32(at+4,unit,true);d.setUint32(at+8,rate,true);d.setUint8(at+12,sector);d.setUint8(at+13,dv.getUint8(expOff+i));
 }
 return{meta,bytes:out,sha:await fingerprint(out),phaseRaw,phaseSha};
}
export async function computeEconomicLaneCandidate({record,descriptor,phaseDescriptor,row,entry,roster,previous,from,through,phaseSequence,phaseParentDigest,phaseDigest,segmentIndex=0,segmentCount=1,expectedPhaseCounts,verifySource,verifyPrevious}={},authority){
 check(authority===economicLaneAuthority&&descriptor instanceof Uint8Array&&phaseDescriptor instanceof Uint8Array&&record?.modelOnly===true&&record.formalWrites===0&&H(record.sha)&&await fingerprint(descriptor)===record.sha&&H(record.phaseSha)&&await fingerprint(phaseDescriptor)===record.phaseSha&&typeof verifySource==='function'&&await verifySource(record)===true,'trusted lane descriptor');
 const d=new DataView(descriptor.buffer,descriptor.byteOffset,descriptor.byteLength),n=d.getUint32(0,true),base=Math.ceil((4+n)/8)*8,m=JSON.parse(dec.decode(descriptor.subarray(4,4+n))),[epochId,epoch,,opening]=m.anchor??[];
 check(n>0&&n<=8192&&m.kind==='anonymous-current-economic-lane-source-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.openingSha===entry.sha&&m.staticProof===record.staticProof&&m.phaseSha===record.phaseSha&&m.district===row.district&&m.population===row.population&&m.households===row.households&&m.units===row.units&&N(m.first)&&m.first%LANE===0&&N(m.count)&&m.count===Math.min(LANE,m.population-m.first)&&m.count>0&&base+14*m.count===descriptor.length&&N(epoch)&&N(opening)&&N(from)&&N(through)&&from>=opening&&through>from&&through-from<=MAX&&N(phaseSequence)&&phaseSequence>0&&H(phaseParentDigest)&&H(phaseDigest)&&N(segmentIndex)&&N(segmentCount)&&segmentCount>=1&&segmentCount<=2&&segmentIndex<segmentCount,'lane bounds');
 const p=decodeDescriptor(phaseDescriptor,{row,entry,first:m.first,count:m.count,roster,epoch,openingWorldMs:opening});check(p.sourceStaticProof===m.staticProof,'phase descriptor binding');
 let priorPhase=p.phase,accrued=new Float64Array(m.count),priorLaneStateDigest=null;
 if(previous){check(typeof verifyPrevious==='function'&&await verifyPrevious(previous)===true&&previous.through===from&&previous.first===m.first&&previous.count===m.count&&previous.phaseDigest===(segmentIndex?phaseDigest:phaseParentDigest)&&previous.phase instanceof Uint8Array&&previous.phase.length===m.count&&previous.accrued instanceof Float64Array&&previous.accrued.length===m.count,'prior lane state');priorPhase=previous.phase;accrued=previous.accrued.slice();priorLaneStateDigest=await dig([previous.phaseDigest,previous.through,await fingerprint(previous.phase),await fingerprint(bytes(previous.accrued))])}
 else check(from===opening&&phaseSequence===1&&segmentIndex===0,'first lane starts exactly at opening');
 const nextPhase=new Uint8Array(m.count),seen=new Uint8Array(m.count),counts=new Array(12).fill(0),wages=[],shops=[];
 const pd=new DataView(phaseDescriptor.buffer,phaseDescriptor.byteOffset,phaseDescriptor.byteLength),pb=Math.ceil((4+pd.getUint32(0,true))/8)*8;let workedPersonMs=0;
 p.plan.forEach((local,phase,bounds,activation)=>{
  check(N(local)&&local<m.count&&seen[local]===0,'actor coverage');seen[local]=1;
  const at=base+local*14,i=m.first+local,home=d.getUint32(at,true),unit=d.getUint32(at+4,true),rate=d.getUint32(at+8,true),sector=d.getUint8(at+12);
  const child=!!(pd.getUint8(pb+14*local)&1);
  check(home<m.households&&(unit===0xffffffff?rate===0&&sector===255:unit<m.units&&rate>0&&rate<=100000&&sector<12)&&N(accrued[local])&&(rate?accrued[local]<rate*SHIFT:accrued[local]===0),'actor source');
  let cursor=from,prior=phase(date(from,epoch),minute(from,epoch),from);check(prior===priorPhase[local],'prior phase mismatch');
  while(cursor<through){
   const day=date(cursor,epoch),start=epoch+(day-1)*DAY;let bound=Math.min(through,start+DAY);
   if(activation>cursor&&activation<bound)bound=activation;
   for(const b of bounds){if(typeof b!=='number'||!Number.isFinite(b))continue;const t=start+Math.ceil(b)*MIN;if(t>cursor&&t<bound&&t<=start+DAY)bound=t}
   let fullDue=false;
   if(prior===2){check(rate>0,'work without post');const threshold=SHIFT*rate,pending=accrued[local];check(N(pending)&&pending<threshold,'wage accrual');const dueAt=cursor+Math.ceil((threshold-pending)/rate);if(dueAt<=bound){bound=dueAt;fullDue=true}
    accrued[local]+=(bound-cursor)*rate;workedPersonMs+=bound-cursor;check(N(accrued[local])&&N(workedPersonMs),'work numerator overflow')}
   const after=phase(date(bound,epoch),minute(bound,epoch),bound);check(N(after)&&after<12,'phase value');
   if(fullDue||(bound!==activation&&prior===2&&after!==prior&&accrued[local]>0)){
    wages.push([bound,i,accrued[local],home,unit,rate,sector]);accrued[local]%=SHIFT;
   }
   if(!child&&bound!==activation&&prior!==10&&after===10)shops.push([bound,home]);
   prior=after;cursor=bound;
  }
  nextPhase[local]=prior;counts[prior]++;
 });
 check(seen.every(x=>x===1)&&wages.length<=2*m.count&&shops.length<=2*m.count,'lane event bounds');
 wages.sort(cmp);shops.sort(cmp);
 // Fixed-width compact event vectors (offset in elapsed window), avoiding
 // duplicated object matrices during district merge.
 const wageBytes=new Uint8Array(wages.length*28),w=new DataView(wageBytes.buffer);for(let k=0;k<wages.length;k++){const [at,i,num,home,unit,rate,sector]=wages[k],p=k*28;w.setUint32(p,at-from,true);w.setUint32(p+4,i,true);w.setFloat64(p+8,num,true);w.setUint32(p+16,home,true);w.setUint32(p+20,unit,true);w.setUint32(p+24,rate*16+sector,true)}
 const shopBytes=new Uint8Array(shops.length*8),s=new DataView(shopBytes.buffer);for(let k=0;k<shops.length;k++){s.setUint32(k*8,shops[k][0]-from,true);s.setUint32(k*8+4,shops[k][1],true)}
 if(expectedPhaseCounts)check(JSON.stringify(counts)===JSON.stringify(expectedPhaseCounts),'sealed lane phase counts mismatch');
 const meta={kind:'anonymous-economic-lane-candidate-v1',modelOnly:true,formalWrites:0,openingSha:m.openingSha,sourceSha:record.sha,district:m.district,first:m.first,count:m.count,phaseSequence,phaseParentDigest,phaseDigest,...(priorLaneStateDigest?{priorLaneStateDigest}:{}),...(segmentCount>1?{segmentIndex,segmentCount}:{}),from,through,counts,workedPersonMs,wageEvents:wages.length,shoppingEvents:shops.length,columns:await Promise.all([nextPhase,accrued,wageBytes,shopBytes].map(x=>fingerprint(bytes(x))))};
 return {meta,digest:await dig(meta),phase:nextPhase,accrued,wageBytes,shopBytes,actualWages:null,actualSales:null,formalWrites:0,modelOnly:true};
}
export async function verifyEconomicLaneCandidate(c,{district,openingSha,phaseDigest,from,through,first,count,sourceSha}={}){
 const m=c?.meta;check(c?.modelOnly===true&&c.formalWrites===0&&m?.kind==='anonymous-economic-lane-candidate-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.district===district&&m.openingSha===openingSha&&m.phaseDigest===phaseDigest&&m.from===from&&m.through===through&&m.first===first&&m.count===count&&m.sourceSha===sourceSha&&c.phase instanceof Uint8Array&&c.phase.length===count&&c.accrued instanceof Float64Array&&c.accrued.length===count&&c.wageBytes instanceof Uint8Array&&c.wageBytes.length===m.wageEvents*28&&c.shopBytes instanceof Uint8Array&&c.shopBytes.length===m.shoppingEvents*8&&await dig(m)===c.digest&&JSON.stringify(await Promise.all([c.phase,c.accrued,c.wageBytes,c.shopBytes].map(x=>fingerprint(bytes(x)))))===JSON.stringify(m.columns),'economic lane candidate proof');
 return true;
}
