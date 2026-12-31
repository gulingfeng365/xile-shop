import test from 'node:test';
import assert from 'node:assert/strict';
import {directory,scenario,takeListing} from './storefront-lease.mjs';
const space={id:'door-4',use:'retail',kind:'building',district:'YD-XL-XLC-YX',usableM2:88,
  door:{id:'door-4',point:[120,240]}};
const listing={id:'offer-4',unitId:'shop-4:1',revision:'r1',rightId:'authority-49',
  buildingId:space.id,district:'YD-XL-XLC-YX',city:3,use:'commercial',canLet:true,occupancy:'vacant',
  existingOperator:null,tenant:null,currency:'联邦币',rent:31,deposit:8,periodMs:100,
  startsAt:300,endsAt:500,letM2:46};
const me={principal:'test-only',role:'synthetic-old-role'};
const req={listingId:listing.id,revision:'r1',unitId:listing.unitId,firmId:'synthetic-cafe',requestId:'command-1'};
const page=(ls,sp=space,n=400)=>directory({district:'YD-XL-XLC-YX',listings:ls,locate:()=>sp,now:n});
// Isolated stand-in for the ORIGINAL owner transaction, not a server, ledger, or production binding.
// Stage binding & receipt together; exceptions leave both untouched. Simulate two overlapping requests.
function owner({funded=true,fail=false,covered=true}={}){
 let queue=Promise.resolve(),state={binds:new Map(),replays:new Map()};
 return {state:()=>state,transaction(fn){
   const run=queue.then(async()=>{
     const draft={binds:new Map(state.binds),replays:new Map(state.replays)};
     const result=await fn({
       replay:k=>draft.replays.get(k),elapsed:()=>400,
       managedFirm:(s,f)=>[[me.principal,me.role,req.firmId],['another-tenant','another-role','other-shop']].some(([p,r,k])=>s.principal===p&&s.role===r&&f===k)?{id:f,city:3,sealed:false}:null,
       listing:k=>k===listing.id?{...listing}:null,space:()=>space,coversUnit:()=>covered,
       accept:({key,fingerprint,listing:l,firm})=>{
         if(!funded)return {ok:false,reason:'original-owner-declined'};
         if(draft.binds.has(l.unitId))return {ok:false,reason:'occupied'};
         const result={ok:true,lease:'synthetic-receipt-1',firm:firm.id,unit:l.unitId};
         draft.binds.set(l.unitId,firm.id);
         if(fail)throw Error('simulated original owner failure');
         draft.replays.set(key,{fingerprint,result});return result;
       }
     });
     state=draft;return result;
   }); queue=run.catch(()=>{});return run;
 }};
}
test('only exact retail doorway and an explicitly offered commercial unit are listed',()=>{
 assert.equal(page([]).length,0);
 const [r]=page([listing]); assert.equal(r.letM2,46);assert.deepEqual(r.door,[120,240]);
 assert.equal(r.rent,31);assert.equal(r.rightId,undefined);assert.equal(r.tenant,undefined);
 for(const changes of [{canLet:false},{use:'housing'},{tenant:'incumbent'},{existingOperator:'closed-firm'},
  {occupancy:'unknown'},{endsAt:400},{startsAt:401},{rent:-1},{letM2:89},{rightId:''},{currency:'other'}])
   assert.deepEqual(page([{...listing,...changes}]),[]);
 for(const sp of [{...space,use:'housing'},{...space,door:{...space.door,id:'another'}},null])
   assert.deepEqual(page([listing],sp),[]);
});
test('conflicting offers withdrawn; separate units may share a door',()=>{
 assert.deepEqual(page([listing,{...listing,id:'another-offer'}]),[]);
 assert.deepEqual(page([listing,{...listing,unitId:'another-unit'}]),[]);
 const second={...listing,id:'second-offer',unitId:'second-unit'};
 assert.deepEqual(page([listing,second]),[]);
 assert.equal(page([listing,{...second,letM2:42}]).length,2);
 const decimal={...space,usableM2:0.3};
 assert.equal(page([{...listing,letM2:0.1},{...second,letM2:0.2}],decimal).length,2);
 assert.deepEqual(page([{...listing,letM2:0.1},{...second,letM2:0.20000000000000004}],decimal),[]);
 assert.throws(()=>page(Array(129).fill(listing)),RangeError);
});
test('stale revision, wrong firm, wrong role and unsupported owner never grant a lease',async()=>{
 const o=owner();for(const args of [[null,me,req],[o,{},req],[o,{...me,role:'other-role'},req],[o,me,{...req,revision:'r0'}],
   [o,me,{...req,firmId:'other'}],[o,me,{...req,unitId:'elsewhere'}]]){
    assert.equal((await takeListing(...args)).ok,false);
 }assert.equal(o.state().binds.size,0);
});
test('atomic contention, same-intent replay, changed-intent denial and one company binding',async()=>{
 const o=owner();
 const [first,second,third]=await Promise.all([takeListing(o,me,req),
  takeListing(o,{principal:'another-tenant',role:'another-role'},{...req,firmId:'other-shop',requestId:'command-2'}),takeListing(o,me,req)]);
 assert.equal(first.ok,true);assert.deepEqual(first,third);assert.equal(second.reason,'occupied');
 assert.equal((await takeListing(o,me,{...req,firmId:'another'})).reason,'request-id-reused');
 assert.equal(o.state().binds.size,1);assert.equal(o.state().replays.size,1);
});
test('owner rejection or exception cannot leave a binding/receipt',async()=>{
 const a=owner({funded:false}),b=owner({fail:true});
 assert.equal((await takeListing(a,me,req)).ok,false);await assert.rejects(takeListing(b,me,req));
 for(const o of [a,b]){assert.equal(o.state().binds.size,0);assert.equal(o.state().replays.size,0);}
});
test('footfall and rent change estimated break-even but never post income',()=>{
 const x={rent:50,otherFixed:20,salePrice:10,unitCost:6,visits:80,conversion:.25};
 assert.deepEqual(scenario(x),{units:20,estimatedNet:10,breakEvenUnits:18,bookedRevenue:null});
 assert.equal(scenario({...x,visits:40}).estimatedNet,-30);assert.equal(scenario({...x,rent:90}).estimatedNet,-30);
 assert.equal(scenario({...x,conversion:null}),null);assert.equal(scenario({...x,unitCost:12}).breakEvenUnits,null);
});

// Minimal DOM checks exercise real bindings rather than duplicating UI logic.
import {mountShopPicker} from './storefront-lease-picker.mjs';
class Node {
 constructor(tag){this.tag=tag;this.children=[];this.value='';this.actions={};this.ownerDocument={createElement:t=>new Node(t)};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this[k]=v;}
 addEventListener(k,fn){this.actions[k]=fn;}
 collect(tag){return [...(this.tag===tag?[this]:[]),...this.children.flatMap(x=>x.collect(tag))];}
}
test('select a listed unit, see costs, retry lost reply idempotently, then remove occupied listing',async()=>{
 const root=new Node('main'),requests=[];let booked=false;
 const view=mountShopPicker(root,{scope:()=>'S',firmId:req.firmId,newId:()=>req.requestId,
   load:()=>page(booked?[]:[listing]),submit:async cmd=>{
     requests.push(cmd);if(requests.length===1)throw Error('disconnected');
     booked=true;return {ok:true,unit:listing.unitId,firm:req.firmId,leaseId:'L'};
   }});
 await view.ready;const btn=root.collect('button')[0],fields=root.collect('input');
 [100,20,10,6,19].forEach((v,i)=>{fields[i].value=String(v);fields[i].actions.input();});
 assert.match(root.collect('output')[0].textContent,/净收益 30/);
 await btn.actions.click();assert.match(root.collect('p').at(-1).textContent,/回执未确认/);
 await btn.actions.click();assert.deepEqual(requests,[req,req]);assert.equal(root.collect('button').length,0);
 assert.match(root.collect('p').at(-1).textContent,/已收到本企业签约回执/);view.dispose();assert.equal(root.children.length,0);
});
test('account switch disables stale listing command',async()=>{
 let session='old',calls=0;const root=new Node('main');
 const v=mountShopPicker(root,{scope:()=>session,firmId:'F',load:()=>page([listing]),submit:()=>{calls++;}});
 await v.ready;const old=root.collect('button')[0];session='new';await old.actions.click();
 session='old';await old.actions.click();assert.equal(calls,0);assert.equal(root.children.length,0);v.dispose();
});

import {buildingSpace} from '../../site/city2d-map-contract.js';
import {layoutBlock,streetRect} from '../../site/city2d-rebuild-block.js';
test('actual national map interface: measured retail door/area is not an offer until rights exist',()=>{
 const spec={kind:'service',type:'shop',use:'retail',frontage:288,depth:240,levels:1,
  capacity:{unit:'customers',amount:12},grossM2:120,usableM2:90,freeM2:76,walkableM2:66};
 const b=layoutBlock(streetRect(310,1001,2,2),true,[{id:'shop-east',district:listing.district,spec}],[]).lots[0];
 const measured=buildingSpace(b);
 assert.equal(measured.footprintM2,120);assert.deepEqual(page([],measured),[]);
 const row=page([{...listing,buildingId:b.id}],measured)[0];
 assert.deepEqual(row.door,measured.door.point);assert.equal(row.letM2,46);
});

test('a single valid quote never bypasses full inventory checks',async()=>{
 const o=owner({covered:false});
 assert.equal((await takeListing(o,me,req)).reason,'unverified-building-inventory');
 assert.equal(o.state().binds.size,0);
});

test('missing scope and a foreign receipt cannot confirm a lease',async()=>{
 let reads=0;const root=new Node('main'),load=()=>{reads++;return page([listing]);};
 await mountShopPicker(root,{scope:()=>undefined,firmId:'F',load}).ready;
 assert.equal(reads,0);assert.equal(root.children.length,0);
 const v=mountShopPicker(root,{scope:()=>'active',firmId:'F',load,newId:()=>'k',
   submit:()=>({ok:true,unit:listing.unitId,firm:'other',leaseId:'L'})});
 await v.ready;await root.collect('button')[0].actions.click();
 assert.match(root.collect('p').at(-1).textContent,/回执未确认/);v.dispose();
});
