import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {helperSource,stageR1260AcceptedOrdinaryReceipt,proofPins,pairs} from './stage-r1260-accepted-ordinary-receipt.mjs';
const h=await import('data:text/javascript;base64,'+Buffer.from(helperSource+'\nexport {__xlOrdinaryAcceptedEnabledR1260 as enabled,__xlOrdinaryRequestHashR1260 as hash,__xlOrdinaryAcceptedProofR1260 as make,__xlOrdinaryReadAcceptedR1260 as read,__xlOrdinaryAttachAcceptedR1260 as attach};').toString('base64'));
assert.equal(h.enabled,false);
const pin={world:'YD',major:1,minor:0,frame:'XL-KM-SE-1',unitsPerMetre:24,revision:'current',manifestDigest:'a'.repeat(64)};
const scope='b'.repeat(64),life='c'.repeat(64),release='d'.repeat(64),version=8,base={pin,scene:'street',district:'D',seq:12,motionMs:1000,point:[12.25,30.5]},after={...base,seq:13,motionMs:1400,point:[16.5,30.5]};
const body={pin,action:'move',seq:12,points:[[14.25,30.5],[16.5,30.5]],acceptPrefix:true};
const context={pin,scope,life,release,version,before:base,after,body,reply:{ok:true,pose:after}};
const p=await h.make(context);assert.ok(p);assert.equal(p.groundAfter,13);assert.equal(p.outerAfter,9);assert.equal(p.count,2);assert.equal(p.requestHash,await h.hash(body,pin,scope,life));
const different={...body,points:[[13,30.5],body.points[1]]};
assert.notEqual(await h.hash(different,pin,scope,life),p.requestHash);
assert.notEqual(await h.hash({...body,resumeFrom:[...base.point,base.motionMs]},pin,scope,life),p.requestHash);
assert.equal(await h.hash({...body,unexpected:true},pin,scope,life),null);
assert.equal(await h.hash({...body,pin:{...pin,unexpected:true}},pin,scope,life),null);
assert.equal(await h.hash({...body,points:[[NaN,0]]},pin,scope,life),null);
assert.equal(await h.hash({...body,acceptPrefix:false},pin,scope,life),null);
const partial={...after,point:body.points[0]};
const prefix=await h.make({...context,after:partial,reply:{ok:true,pose:partial,acceptedPoints:1}});assert.equal(prefix.count,1);assert.deepEqual(prefix.point,body.points[0]);
assert.equal(await h.make({...context,reply:{ok:false,pose:after}}),null);
assert.equal(await h.make({...context,reply:{ok:true,pose:after,acceptedPoints:1}}),null);
assert.equal(await h.make({...context,body:{...body,resumeFrom:[0,0,1000]}}),null);
assert.equal(await h.make({...context,after:{...after,seq:15},reply:{ok:true,pose:{...after,seq:15}}}),null);
const near={...after,point:[16.6,30.5]};assert.equal(await h.make({...context,after:near,reply:{ok:true,pose:near}}),null);
const indoorBase={...base,scene:'indoor',door:'door-a',level:2},indoorAfter={...after,scene:'indoor',door:'door-a',level:3};
assert.equal(await h.make({...context,before:indoorBase,after:indoorAfter,reply:{ok:true,pose:indoorAfter}}),null);
const W={scope,pin,ground:{pose:after}},auth={scope,life,version,pin,release},k='acceptedOrdinaryReceiptV1';
assert.equal(h.attach(W,{...p},auth),W); // unbranded lookalike cannot write
const saved=h.attach(W,p,auth);assert.equal(saved[k],p);assert.equal(W[k],undefined);
assert.equal(h.attach(W,p,{...auth,life:'e'.repeat(64)}),W);
assert.equal(h.attach({...W,large:'x'.repeat(65500)},p,auth).acceptedOrdinaryReceiptV1,undefined);
const readCtx={record:saved,scope,life,pin,release,version:9,requestHash:p.requestHash};
assert.equal((await h.read(readCtx)).kind,'accepted');
for(const q of [
 {...readCtx,version:10},{...readCtx,scope:'e'.repeat(64)},{...readCtx,life:'e'.repeat(64)},
 {...readCtx,release:'e'.repeat(64)},{...readCtx,requestHash:await h.hash(different,pin,scope,life)},
 {...readCtx,record:{...saved,ground:{pose:{...after,point:[16.6,30.5]}}}},
 {...readCtx,record:{...saved,[k]:{...p,count:3}}},
 {...readCtx,record:{...saved,pin:{...pin,revision:'new'}}},
 {...readCtx,record:W}
])assert.equal(await h.read(q),null);
assert(pairs.some(([a,b])=>a.includes('d.finish')&&b.includes('acceptedOrdinaryProof')));
assert(pairs.some(([a,b])=>a.includes('presenceArgs')&&b.includes('stableStep&&N.ordinaryFoot===!0')));
assert.equal(pairs.filter(([a,b])=>b.includes('length>65536')&&b.includes('delete')).length,2);
if(process.argv[2]){const raw=readFileSync(process.argv[2],'utf8'),r=stageR1260AcceptedOrdinaryReceipt(raw);assert.equal(r.candidateSHA256,proofPins.candidate);assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:r.candidate}).status,0);}
console.log('Pure exact original accepted-only receipt contracts passed. No runtime, GET, owner write, schema or activation.');