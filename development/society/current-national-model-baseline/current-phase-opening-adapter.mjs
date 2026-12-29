// Private host adapter. Only a separately verified storage-closure reader may
// supply the immutable opening bytes; never mount a public/financial endpoint.
import {encodeDescriptor} from './current-phase-plan-cache.mjs';
import {fingerprint,buildPhasePlan,phaseNames} from './current-phase-owner.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const check=(v,why)=>{if(!v)throw Error(why)};
const bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=x=>Number.isSafeInteger(x)&&x>=0;
const parse=x=>JSON.parse(dec.decode(x));
const digest=x=>fingerprint(enc.encode(JSON.stringify(x)));
export async function verifyCurrentOpening({manifest,entry,row,sourceBytes,compressed,roster,epoch,openingWorldMs}){
 check(manifest.kind==='national-current-model-opening-manifest-v1'&&manifest.complete===true&&manifest.modelOnly===true&&manifest.formalWrites===0&&manifest.executedEvents===0&&manifest.priorHistoryReplayed===false&&manifest.activationReady===false&&manifest.anchor[1]===epoch&&manifest.anchor[3]===openingWorldMs,'opening manifest');
 check(row.district===entry.district&&row.population===entry.people&&row.households===entry.households&&H(row.digest)&&H(entry.sha),'opening catalogue');
 check(sourceBytes instanceof Uint8Array&&sourceBytes.length<=4194304&&await fingerprint(sourceBytes)===row.digest,'source digest');
 check(compressed instanceof Uint8Array&&compressed.length===entry.bytes&&compressed.length<=5000000&&await fingerprint(compressed)===entry.sha,'opening digest');
 const fixedSize=2*row.population+8*row.households+4*row.jobs+8*row.units;
 check(N(entry.raw)&&entry.raw>=fixedSize+8&&entry.raw<=fixedSize+1048576&&entry.raw<=21000000,'opening frame limit');
 const raw=new Uint8Array(entry.raw),r=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let off=0;
 try{for(;;){const {done,value}=await r.read();if(done)break;check(off+value.length<=raw.length,'gzip overflow');raw.set(value,off);off+=value.length}}finally{await r.cancel().catch(()=>{});r.releaseLock()}
 check(off===raw.length,'gzip undersize');
 const n=new DataView(raw.buffer).getUint32(0,true),base=Math.ceil((4+n)/8)*8;
 check(n>0&&n<=8192&&base+fixedSize===raw.length,'header alignment');
 const h=parse(raw.subarray(4,4+n));
 const fields=[['phase','Uint8Array',row.population,row.population],['householdOpeningCash','Float64Array',row.households,8*row.households],['postHolders','Uint32Array',row.jobs,4*row.jobs],['experience','Uint8Array',row.population,row.population],['businessOpeningFunds','Float64Array',row.units,8*row.units]];
 check(h.kind==='national-current-model-opening-v1'&&h.source===row.digest&&h.sourceRoot===manifest.sourceRoot&&h.plannerHash===manifest.plannerHash&&h.district===row.district&&same(h.anchor,manifest.anchor)&&h.day===manifest.day&&h.minute===manifest.minute&&h.modelOnly===true&&h.formalWrites===0&&h.executedEvents===0&&h.priorHistoryReplayed===false&&h.actualAttendance===null&&h.actualWages===null&&h.actualAssets===null&&h.population===row.population&&h.households===row.households&&h.assignedModelPosts===row.employed&&h.partitions===entry.partitions&&h.partitionPhaseDigest===entry.phaseDigest&&same(h.fields,fields)&&H(h.staticProof),'opening control');
 const {d,income}=parse(sourceBytes);
 check(d.district===row.district&&d.city===row.city&&d.population===row.population&&d.places.length===row.settlements&&Array.isArray(d.roads)&&income.district===d.district,'source roster');
 d.ordinalFirst=row.ordinalFirst;
 const book=roster.openingRoster(d);Object.assign(book,roster.planWorksites(d,book));
 check(book.posts===row.employed&&book.capacity===row.jobs&&book.units===row.units&&book.families.length===row.households+1,'roster count');
 check(await digest(await Promise.all([book.flags,book.assignment,book.families,book.sites].map(x=>fingerprint(bytes(x)))))===h.staticProof,'roster static proof');
 const phase=raw.subarray(base,base+row.population),counts=new Array(10).fill(0);
 for(const x of phase){check(x<10,'opening phase');counts[x]++}
 check(counts.every((v,i)=>v===h.phaseCounts[phaseNames[i]]),'opening phase totals');
 const dv=new DataView(raw.buffer),cashOff=base+row.population,postOff=cashOff+8*row.households,expOff=postOff+4*row.jobs,fundOff=expOff+row.population;
 let assigned=0,cash=0,funds=0;
 for(let i=0;i<row.population;i++){const rank=book.assignment[i];if(rank>=0){check(dv.getUint32(postOff+rank*4,true)===i+1,'post holder mismatch');assigned++}}
 for(let i=0;i<row.jobs;i++){const holder=dv.getUint32(postOff+4*i,true);check(holder===0||(holder<=row.population&&book.assignment[holder-1]===i),'duplicate post holder')}
 for(let i=0;i<row.households;i++){const x=dv.getFloat64(cashOff+i*8,true);check(N(x),'opening household cash');cash+=x}
 for(let i=0;i<row.units;i++){const x=dv.getFloat64(fundOff+i*8,true);check(N(x),'opening enterprise funds');funds+=x}
 check(assigned===h.assignedModelPosts&&cash===h.openingModelCash&&funds===h.openingModelBusinessFunds,'opening economic conservation');
 // No fabricated transactions: all five original columns survive unchanged.
 // The continuation changes only activity phase, which is separate from actual life/financial owner.
 return {verified:true,openingSha:entry.sha,phase,openingColumns:raw,header:h,
  descriptor(first,count){return encodeDescriptor({d,book,roster,row,entry,header:h,phase,first,count})},
  range(first,count){return {verified:true,openingSha:entry.sha,phase:phase.subarray(first,first+count),plan:buildPhasePlan({d,book,...roster,epoch,openingWorldMs,first,count})}}};
}

