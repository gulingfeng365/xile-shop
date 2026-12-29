// Private typed-array food-stage checkpoint codec. Persist only within the
// SAME model economic CAS envelope; no independent food head or account writes.
import {fingerprint} from '../current-national-model-baseline/current-phase-owner.mjs';
export const foodCheckpointAuthority=Symbol('combined anonymous model food checkpoint');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0,MAX=64*1024*1024;
const check=(x,t)=>{if(!x)throw Error(t)},enc=new TextEncoder(),dec=new TextDecoder('utf8',{fatal:true}),bytes=x=>new Uint8Array(x.buffer,x.byteOffset,x.byteLength);
async function zip(raw){return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer())}
async function unzip(data,size){const raw=new Uint8Array(size),reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let at=0;try{for(;;){const q=await reader.read();if(q.done)break;check(at+q.value.length<=size,'food frame expansion');raw.set(q.value,at);at+=q.value.length}}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}check(at===size,'food frame length');return raw}
export async function packCombinedFoodCheckpoint({prepared,combinedModelHead}={},authority){
 check(authority===foodCheckpointAuthority&&prepared?.modelOnly===true&&prepared.formalWrites===0&&H(prepared.openingSha)&&H(prepared.foodDigest)&&H(prepared.accountStageDigest)&&H(combinedModelHead)&&prepared.receipt?.stageOnly===true&&prepared.receipt?.digest===prepared.foodDigest&&prepared.receipt.formalWrites===0,'private prepared food checkpoint');
 const s=prepared.state,{pantry,served,payroll,queue,...state}=s;
 check(pantry instanceof Uint16Array&&served instanceof Float64Array&&payroll instanceof Uint32Array&&queue instanceof Map&&pantry.length===served.length&&N(state.sequence)&&state.sequence>0&&N(state.through)&&prepared.receipt.sequence===state.sequence&&prepared.receipt.through===state.through,'food state shape');
 const q=new Uint8Array(queue.size*12),d=new DataView(q.buffer);let offset=0;
 for(const [h,t] of queue){check(N(h)&&h<pantry.length&&N(t)&&t<=state.through,'food queue entries');d.setUint32(offset,h,true);d.setFloat64(offset+4,t,true);offset+=12}
 const meta={kind:'current-combined-model-food-checkpoint-v1',modelOnly:true,formalWrites:0,openingSha:prepared.openingSha,foodDigest:prepared.foodDigest,accountStageDigest:prepared.accountStageDigest,combinedModelHead,receipt:prepared.receipt,state,columns:[pantry.length,served.length,payroll.length,queue.size]};
 const h=enc.encode(JSON.stringify(meta)),base=Math.ceil((4+h.length)/8)*8,raw=new Uint8Array(base+pantry.byteLength+served.byteLength+payroll.byteLength+q.length);check(raw.length<=MAX,'food checkpoint cap');
 new DataView(raw.buffer).setUint32(0,h.length,true);raw.set(h,4);offset=base;for(const a of [bytes(pantry),bytes(served),bytes(payroll),q]){raw.set(a,offset);offset+=a.length}
 const compressed=await zip(raw);return{modelOnly:true,formalWrites:0,foodDigest:prepared.foodDigest,combinedModelHead,accountStageDigest:prepared.accountStageDigest,rawBytes:raw.length,rawSha:await fingerprint(raw),bytes:compressed,sha:await fingerprint(compressed)};
}
export async function restoreCombinedFoodCheckpoint({record,compressed,expectedOpeningSha,expectedCombinedModelHead}={},authority){
 check(authority===foodCheckpointAuthority&&record?.modelOnly===true&&record.formalWrites===0&&H(record.foodDigest)&&H(record.accountStageDigest)&&record.combinedModelHead===expectedCombinedModelHead&&H(record.rawSha)&&N(record.rawBytes)&&record.rawBytes>0&&record.rawBytes<=MAX&&compressed instanceof Uint8Array&&compressed.length>0&&await fingerprint(compressed)===record.sha,'combined food checkpoint proof');
 const raw=await unzip(compressed,record.rawBytes);check(await fingerprint(raw)===record.rawSha,'combined food raw digest');
 const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),n=d.getUint32(0,true),base=Math.ceil((4+n)/8)*8;
 check(n>0&&n<=65536&&base<=raw.length,'food header bound');const m=JSON.parse(dec.decode(raw.subarray(4,4+n))),[a,b,c,q]=m.columns??[];
 check(m.kind==='current-combined-model-food-checkpoint-v1'&&m.modelOnly===true&&m.formalWrites===0&&m.openingSha===expectedOpeningSha&&m.foodDigest===record.foodDigest&&m.combinedModelHead===expectedCombinedModelHead&&m.accountStageDigest===record.accountStageDigest&&m.receipt?.digest===m.foodDigest&&m.receipt.formalWrites===0&&m.columns.length===4&&N(a)&&N(b)&&N(c)&&N(q)&&a===b&&q<=a&&base+2*a+8*b+4*c+12*q===raw.length,'food frame metadata');
 const pantry=new Uint16Array(a),served=new Float64Array(b),payroll=new Uint32Array(c),queue=new Map();let offset=base;
 for(const x of [pantry,served,payroll]){bytes(x).set(raw.subarray(offset,offset+x.byteLength));offset+=x.byteLength}
 for(let i=0;i<q;i++){const home=d.getUint32(offset,true),t=d.getFloat64(offset+4,true);check(home<a&&N(t)&&!queue.has(home),'food queue shape');queue.set(home,t);offset+=12}
 return {modelOnly:true,formalWrites:0,openingSha:m.openingSha,foodDigest:m.foodDigest,combinedModelHead:m.combinedModelHead,accountStageDigest:m.accountStageDigest,state:{...m.state,pantry,served,payroll,queue},receipt:m.receipt};
}
