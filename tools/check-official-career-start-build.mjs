// Static build check. No Worker execution, requests, fixtures or game startup.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {SourceTextModule} from 'node:vm';
import assert from 'node:assert/strict';
import {composeCareerStartClock,edits} from './compose-official-career-start-clock.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const source=read('../development/society/compose-world63-r862-career-metro.mjs');
const owner='const _xlCareerPresenceV1=('+source.slice(source.indexOf('function createCareerPresenceEvidence'),source.indexOf('\n\nconst originalPulse'))+')(w1);';
assert.equal(sha(owner),'3c90b586d3c3c0fb4bcb765e34128363857380d37da7f791382491e364313277');
const parse=s=>assert.equal(new SourceTextModule(s).status,'unlinked');
parse(owner);
const updated=owner.replace(...edits[0]);
parse(updated);
assert.equal(sha(updated),'23f46d9c18de2a92f1d3c705638076449a2cbf7d9e55312c8d1af7566e8c139f');
assert.ok(updated.includes('async function recheckStart('));
assert.equal(updated.replace(edits[0][1],edits[0][0]),owner);

const input=process.argv[2];
if(!input)throw Error('Supply the original read-only World 1191 worker.js or the exact j7 function');
const raw=readFileSync(input,'utf8');
const full=!raw.startsWith('async function j7(');
const original=full?raw.slice(raw.indexOf('async function j7('),raw.indexOf('var dc={async scheduled',raw.indexOf('async function j7('))):raw;
assert.equal(sha(original),'58299abefc5b004720941d995af5e900176689d34971fc4858118dfaa48d3475');
let host=original;
for(const [key,value] of edits.slice(1)){
 assert.equal(host.split(key).length,2);
 host=host.replace(key,()=>value);
}
parse(host);
assert.equal(sha(host),'5ef86ef7ff37dc62c627be7a70f7a4be906918c21d20c82b0c7989d06a22b438');
let prior=-1;
for(const anchor of ['_careerResamples=0','for(let c=0;c<9','careerStartFence=null','f=await _read()','d=await m2(e)','if(R){if(f.version<R.version)continue','_xlCareerPresenceV1.validate(','_xlCareerPresenceV1.startFence(','_xlCareerPresenceV1.recheckStart(','_careerResamples++;continue','??careerStartFence','await A.batch(']){
 const i=host.indexOf(anchor,prior+1);assert.ok(i>prior,anchor);prior=i;
}
let restored=host;
for(const [a,b] of edits.slice(1).reverse()){
 assert.equal(restored.split(b).length,2);
 restored=restored.replace(b,()=>a);
}
assert.equal(restored,original);
if(full){
 const result=composeCareerStartClock(raw);
 assert.ok(result.output.includes(host)&&result.output.includes(updated));
 parse(result.output);
 console.log('worker.js',result.base,result.candidate);
}
console.log('Reversible build, parsed only. Owner',sha(updated),'host',sha(host));
