import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {effectArtifactBytes,makeEffectVerifier,verifyAuthorizedTransitEffect,quoteTransitFare,makeTransitFarePort} from './effect.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const text=v=>new TextEncoder().encode(JSON.stringify(v));
const hex=v=>Buffer.from(v).toString('hex');
const pins={},keys={};
for(const [type,role] of Object.entries({
 'law-adoption':'law-registrar','motion-passed':'assembly-certifier','cabinet-execution':'cabinet-execution'
})){
 const k=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
 const kid='fixture-'+role,publicKey=hex(await crypto.subtle.exportKey('raw',k.publicKey));
 pins[role]={kid,publicKey};keys[type]={kid,key:k.privateKey};
}
const verify=makeEffectVerifier(pins);
assert.throws(()=>makeEffectVerifier({...pins,'cabinet-execution':pins['assembly-certifier']}),/NOT_INDEPENDENT/);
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
const authorized=await verifyAuthorizedTransitEffect(verify,{adoption,motion,execution},31);
assert.equal(authorized.multiplierBp,9000);
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion},31),/INVALID_ARTIFACT/);
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion,execution:motion},31),/WRONG_AUTHORITY/);
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion,execution:{...execution,body:{...execBody,multiplierBp:5000}}},31),/BAD_AUTHORITY_SIGNATURE/);
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion,execution},29),/BEFORE_ACTIVATION/);
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion,execution},100),/BEFORE_ACTIVATION/);
await assert.rejects(sign('cabinet-execution',{...execBody,fundingMode:'unfunded-public-subsidy'}),/UNSUPPORTED_FUNDING/);
const different=await sign('cabinet-execution',{...execBody,motionDigest:'c'.repeat(64)});
await assert.rejects(verifyAuthorizedTransitEffect(verify,{adoption,motion,execution:different},31),/NOT_BOUND/);

const tariff={approvedId:'tariff-fixture',scope,revision:'r1',minorPerLine:{Y1:15,S1:10,F1:101}};
const legs=[{id:'Y1@10000',line:'Y1'},{id:'S1@330000',line:'S1'}];
const quote=(worldNowMs,opts={})=>quoteTransitFare({scope,legs,tariff,verifiedEffects:[authorized],worldNowMs,...opts});
assert.equal((await quote(99)).totalMinor,25);
assert.equal((await quote(100)).totalMinor,23); // 25 × .9 independently rounded once, not each leg
assert.equal((await quote(199)).multiplierBp,9000);
assert.equal((await quote(200)).totalMinor,25);
assert.equal((await quote(100,{verifiedEffects:[]})).totalMinor,25);
assert.equal((await quote(100,{legs:[{id:'F1@1',line:'F1'}]})).totalMinor,91);
assert.equal((await quote(100,{legs:[{id:'Y1@1',line:'Y1'}],tariff:{...tariff,minorPerLine:{Y1:0}}})).totalMinor,0);
await assert.rejects(quote(100,{tariff:null}),/TARIFF_NOT_APPROVED/);
await assert.rejects(quote(100,{verifiedEffects:[authorized,authorized]}),/OVERLAPPING_EFFECTS/);
await assert.rejects(quote(100,{legs:[{id:'Y1@1',line:'S1'}]}),/INVALID_ROUTE/);

const rows=new Map([['owner:old',{services:legs.map(l=>l.id),ticket:'reserved-before-pricing',priceReceipt:null}]]);
let now=99, raceAt=null, commits=0;
const pricing=()=>({tariff,verifiedEffects:[authorized],worldNowMs:now});
const port=makeTransitFarePort({
 readPricingBasis:async()=>pricing(),readReservation:async({owner,requestId})=>rows.get(owner+':'+requestId),
 compareAndCommitReservation:async x=>{
   if(raceAt!==null){now=raceAt;raceAt=null;}
   const current=await quoteTransitFare({scope,legs:x.legs,...pricing()});
   if(current.quoteId!==x.quote.quoteId)return {status:'basis-changed'};
   commits++;
   const row={services:x.legs.map(l=>l.id),ticket:'ticket'+commits,priceReceipt:current};
   rows.set(x.owner+':'+x.requestId,row);return {status:'reserved',ticket:row.ticket};
 }
});
const input={owner:'owner',scope,legs};
const old=await port.reserve({...input,requestId:'old'});
assert.deepEqual(old,{status:'replayed',ticket:'reserved-before-pricing',priceReceipt:null});
const priceBefore=await port.quote({scope,legs});
raceAt=100;
const changed=await port.reserve({...input,requestId:'q-race',expectedQuoteId:priceBefore.quoteId});
assert.equal(changed.status,'requote'); assert.equal(changed.quote.totalMinor,23); assert.equal(commits,0);
const made=await port.reserve({...input,requestId:'q-race',expectedQuoteId:changed.quote.quoteId});
assert.equal(made.status,'reserved'); assert.equal(made.priceReceipt.totalMinor,23);
now=200;
const same=await port.reserve({...input,requestId:'q-race',expectedQuoteId:priceBefore.quoteId});
assert.equal(same.status,'replayed'); assert.equal(same.priceReceipt.totalMinor,23);assert.equal(commits,1);
assert.equal((await port.reserve({...input,requestId:'q-race',legs:[legs[0]],expectedQuoteId:priceBefore.quoteId})).status,'request-conflict');
assert.equal((await port.quote({scope,legs})).totalMinor,25);
console.log('PASS: real Ed25519 role checks, linked effective scope, one total rounding, stale quote, legacy and priced replays');
