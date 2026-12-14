import {webcrypto} from 'node:crypto';
import {effectArtifactBytes,makeEffectVerifier} from './effect.mjs';
import {makePolicyExecutor} from './policy-executor.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const text=v=>new TextEncoder().encode(JSON.stringify(v));
const hex=v=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join('');
const pins={},keys={};
for(const [type,role] of Object.entries({
 'law-adoption':'law-registrar','motion-passed':'assembly-certifier','cabinet-execution':'cabinet-execution'
})){
 const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const kid='fixture-'+role,publicKey=hex(await crypto.subtle.exportKey('raw',k.publicKey));
 pins[role]={kid,publicKey};keys[type]={kid,key:k.privateKey};
}
const verify=makeEffectVerifier(pins);
async function sign(type,body){
 const {kid,key}=keys[type];return {kid,body,signature:hex(await crypto.subtle.sign('Ed25519',key,effectArtifactBytes(type,kid,body)))};
}
const scope='xile-local', lawVersion='fixture-law-1',kind='transit.fare.multiplier.v1';
const adoption=await sign('law-adoption',{id:'adopt1',lawVersion,scope,adoptedAt:10,effectiveAt:15});
const adoptionDigest=(await verify('law-adoption',adoption)).digest;
const motion=await sign('motion-passed',{id:'motion1',lawVersion,adoptionDigest,scope,kind,
 multiplierBp:9000,passedAt:20,proceedingsDigest:'a'.repeat(64)});
const motionDigest=(await verify('motion-passed',motion)).digest;
const execBody={id:'cabinet1',lawVersion,adoptionDigest,motionId:'motion1',motionDigest,scope,kind,
 multiplierBp:9000,confirmedAt:30,effectiveAt:100,endsAt:200,fundingMode:'operator-revenue-waiver',
 budgetMinor:0,budgetRecordDigest:'b'.repeat(64)};
const execution=await sign('cabinet-execution',execBody);
const rows=new Map();let now=31;const store={read:async id=>rows.get(id),insert:async a=>{rows.set(a.id,{execution_digest:a.executionDigest});return true},status:async s=>[{scope:s}]};
const executor=makePolicyExecutor({pins,store,readWorldTime:async()=>now});
async function rejects(fn,pattern){try{await fn();return false}catch(e){return pattern.test(e.message)}}
const invalid=await rejects(()=>executor.execute({adoption,motion}),/INVALID_WORLD_TIME/);
const write=(await executor.execute({adoption,motion,execution})).status==='recorded';
now=101;const replay=(await executor.execute({adoption,motion,execution})).status==='already-recorded';
const other=await sign('cabinet-execution',{...execBody,id:'later'});
const late=await rejects(()=>executor.execute({adoption,motion,execution:other}),/WINDOW_CLOSED/);
const sameId=await sign('cabinet-execution',{...execBody,budgetRecordDigest:'c'.repeat(64)});
const conflict=await rejects(()=>executor.execute({adoption,motion,execution:sameId}),/ID_CONFLICT/);
if(!(invalid&&write&&replay&&late&&conflict&&rows.size===1))throw Error('fixture failed');
