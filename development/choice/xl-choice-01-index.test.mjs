import test from 'node:test';import assert from 'node:assert/strict';
import {createPublicChoiceIndex,choiceCatalogueAuthority as auth} from './xl-choice-01-index.mjs';
const partition=regionId=>({domain:'shopping',epochId:'test',regionId,query:'exact-sku',sourceWorldVersion:11});
const row=(id)=>({visibility:'public',id,version:'v1',source:'test-owner',label:id,actor:'other-person',budget:12});
test('exact nationwide city partitions, selective update, no private fields or wrong scope',()=>{
 const i=createPublicChoiceIndex(auth);
 for(let n=0;n<63;n++)assert(i.apply({...partition('city'+n),revision:1,kind:'replace',complete:true,upsert:[row('b'),row('a')],remove:[]},auth));
 const before=i.read(partition('city19'),auth);assert.deepEqual(before.rows.map(r=>r.id),['a','b']);assert(!JSON.stringify(before).includes('other-person'));
 assert(i.apply({...partition('city20'),revision:2,parentRevision:1,kind:'delta',complete:true,upsert:[row('c')],remove:['a']},auth));
 assert.deepEqual(i.read(partition('city19'),auth),before);assert.deepEqual(i.read(partition('city20'),auth).rows.map(r=>r.id),['b','c']);
 assert(!i.read({...partition('city19'),query:'other'},auth).complete);assert(!i.read({...partition('city19'),sourceWorldVersion:12},auth).complete);
 assert(!i.read(partition('city19')).complete);
});
test('missing revision and unavailable index cannot claim complete range',()=>{
 const i=createPublicChoiceIndex(auth),q=partition('city1');
 assert(i.apply({...q,revision:1,kind:'replace',complete:true,upsert:[row('a')],remove:[]},auth));
 assert(!i.apply({...q,revision:3,parentRevision:2,kind:'delta',complete:true,upsert:[row('b')],remove:[]},auth));
 assert(!i.read(q,auth).complete);assert.deepEqual(i.read(q,auth).rows,[]);
 assert(i.apply({...q,revision:4,kind:'delta',parentRevision:3,complete:true,upsert:[row('b')],remove:[]},auth));assert(!i.read(q,auth).complete);
 assert(i.apply({...q,revision:5,kind:'replace',complete:true,upsert:[],remove:[]},auth));assert(i.read(q,auth).complete);
 assert(!i.apply({...q,revision:6,kind:'delta',parentRevision:5,complete:true,upsert:[{...row('c'),visibility:'private'}],remove:[]},auth));
});
test('296 district bounded public metadata fixture; one exact partition per operation',()=>{
 const i=createPublicChoiceIndex(auth),N=296,count=100;
 for(let d=0;d<N;d++)assert(i.apply({...partition('district'+d),revision:1,kind:'replace',complete:true,upsert:Array.from({length:count},(_,n)=>row('sku-'+n)),remove:[]},auth));
 let durations=[];
 for(let n=0;n<2000;n++){const t=performance.now();const read=i.read(partition('district'+(n%N)),auth);durations.push(performance.now()-t);assert.equal(read.rows.length,count)}
 durations.sort((a,b)=>a-b);
 console.log('isolated in-memory fixture',{partitions:N,totalSourceRows:N*count,exactQueryRows:count,queries:durations.length,p50Ms:durations[Math.floor(durations.length*.5)],p95Ms:durations[Math.floor(durations.length*.95)]});
 const q=partition('district1');assert(!i.apply({...q,revision:2,parentRevision:1,kind:'delta',complete:true,upsert:[{...row('b'),visibility:'private'}],remove:[]},auth));assert(!i.read(q,auth).complete);assert(i.read(partition('district2'),auth).complete);
});
