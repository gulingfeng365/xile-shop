import test from 'node:test';import assert from 'node:assert/strict';import {r1260ReceivedMaterialPlans} from './stage-r1260-received-material-source.mjs';
const specs=[
  {
    "module": "worker.js",
    "fn": {
      "select": "C7",
      "available": "Y7",
      "open": "s0",
      "near": "oh"
    }
  },
  {
    "module": "pop-service-pilot-runtime.mjs",
    "fn": {
      "select": "Ml",
      "available": "Bl",
      "open": "p4",
      "near": "Nh"
    }
  },
  {
    "module": "pop-retail-pilot-runtime.mjs",
    "fn": {
      "select": "Al",
      "available": "pl",
      "open": "p4",
      "near": "hh"
    }
  }
];
test('source-only original selectors distinguish genuine firms from unique consumed material token',()=>{for(const p of r1260ReceivedMaterialPlans){const {fn}=specs.find(x=>x.module===p.module),source=p.edits.find(e=>e.replacement.startsWith('const _xlReceivedMaterialTokenR1260=')).replacement;const t=new Function('const '+fn.open+'=x=>x&&x.open&&!x.sealed;const '+fn.near+'=(w,b)=>w.firms[0];'+source+';return {select:'+fn.select+',available:'+fn.available+',token:_xlReceivedMaterialTokenR1260}')();const seller={city:1,open:true,stock:3,delivered:7},buyer={city:1,material:0},state={firms:[seller]};assert.equal(t.select(state,buyer),seller);assert.equal(t.available(buyer,seller),true);assert.equal(!!t.available(buyer,{...seller,open:false}),false);assert.equal(!!t.available(buyer,{...seller,stock:0}),false);assert.equal(!!t.available(buyer,{...seller,city:2}),false);assert.equal(t.available(buyer,{...seller,delivered:true}),true);assert.equal(!!t.available(buyer,{delivered:true}),false);assert.equal(t.select(state,{...buyer,material:2}),t.token);assert.equal(t.available({...buyer,material:2},t.token),true);assert.equal(t.available(buyer,t.token),false);assert.equal(t.select(state,{...buyer,material:-1}),null);assert.equal(t.select(state,{...buyer,material:'2'}),null);assert.equal(t.select(state,{city:1}),seller);}});