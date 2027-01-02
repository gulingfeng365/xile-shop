// Actual R1263 modern entry candidate, pure source only.
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {stageR1263MeasuredTurnLifecycle} from './stage-r1263-measured-turn-lifecycle.mjs';
const H=x=>createHash('sha256').update(x).digest('hex'),ck=(x,m)=>{if(!x)throw Error(m)};
export const r1263Entry='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d';
export const originalCity='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72';
const name='city2d-ambient-motion.js',tag='r1263-measured-turn-lifecycle-ed90dece800e';
export function stageR1263TurnCache(s){
 ck(H(s)===originalCity,'actual R1263 city cache source');const prefix="'./"+name+'?v=',edits=[];let a=0;
 while((a=s.indexOf(prefix,a))>=0){const start=a+prefix.length,end=s.indexOf("'",start),old=s.slice(start,end);ck(/^[A-Za-z0-9.-]+$/.test(old)&&old.endsWith('-shared-door-v1'),'actual old ambient import');edits.push({at:start,end,old,replacement:old+'-'+tag});a=end+1}
 ck(edits.length===2&&edits[0].old===edits[1].old,'same exact two current ambient/closure imports');
 let out=s;for(const e of edits.slice().reverse())out=out.slice(0,e.at)+e.replacement+out.slice(e.end);let inv=out;for(const e of edits){ck(inv.slice(e.at,e.at+e.replacement.length)===e.replacement,'cache exact span');inv=inv.slice(0,e.at)+e.old+inv.slice(e.at+e.replacement.length)}ck(inv===s,'exact city cache inverse');
 return{source:out,edits,candidate:H(out)}
}
const gzip=async s=>Buffer.from(await new Response(new Blob([Buffer.from(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).toString('base64');
function slot(s,n){const a=JSON.stringify('/'+n)+':"',i=s.indexOf(a);ck(i>=0&&s.lastIndexOf(a)===i,'unique original slot '+n);const start=i+a.length,end=s.indexOf('"',start),old=s.slice(start,end);return{n,start,end,old,raw:gunzipSync(Buffer.from(old,'base64')).toString()}}
export async function prepareR1263MeasuredTurnEntry(entry){
 ck(H(entry)===r1263Entry,'exact R1263 actual entry');
 const a=slot(entry,name),b=slot(entry,'city2d.js'),p=stageR1263MeasuredTurnLifecycle(a.raw),q=stageR1263TurnCache(b.raw);ck(p.candidate==='ed90dece800e00f6f3ec37db9174a9260ead743c2b686e14750716b22cb7b7bd','exact ambient candidate');
 const edits=[{...a,source:p.source,replacement:await gzip(p.source)},{...b,source:q.source,replacement:await gzip(q.source)}].sort((a,b)=>b.start-a.start);let out=entry;for(const x of edits)out=out.slice(0,x.start)+x.replacement+out.slice(x.end);
 let inv=out;for(const x of edits.slice().reverse()){ck(inv.slice(x.start,x.start+x.replacement.length)===x.replacement,'exact packed replacement');inv=inv.slice(0,x.start)+x.old+inv.slice(x.start+x.replacement.length)}ck(inv===entry,'complete exact entry inverse');
 for(const x of edits)ck(slot(out,x.n).raw===x.source,'packed candidate exact '+x.n);
 return{entry:out,leaves:{[name]:p.source,'city2d.js':q.source},proof:{sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,original:r1263Entry,candidate:H(out),candidateBytes:Buffer.byteLength(out),exactInverse:true,slots:edits.map(x=>({name:x.n,start:x.start,end:x.end,old:H(x.raw),next:H(x.source),packed:H(x.replacement)})),cityCacheEdits:q.edits,ambientEdits:p.edits.map(({at,end,old,replacement})=>({at,end,before:H(old),after:H(replacement)}))}}
}
