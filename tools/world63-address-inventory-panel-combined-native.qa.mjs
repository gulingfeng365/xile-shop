// Run the parent exact panel VM regression, then child response reconciliation.
// All responses are synthetic; no HTTP network, owner account or production write.
import './world63-address-inventory-panel-native.qa.mjs';
import assert from 'node:assert/strict';import vm from 'node:vm';
import {addressInventoryPanel} from '../development/society/world63-address-inventory-control.mjs';
const manifest='a'.repeat(64),hash=n=>n.toString(16).padStart(64,'0'),flush=()=>new Promise(r=>setImmediate(r));
for(const failure of ['network','malformed','503']){
 const dom=Object.fromEntries(['#message','#progress','#inspect','#start','#pause'].map(k=>[k,{disabled:k==='#start'||k==='#pause',textContent:''}]));
 let gets=0,posts=0,writes=0,n=1,state={ok:true,scope:'address-only',manifestSha:manifest,approved:true,scopeHomes:5743,groupCount:90,registered:5737,remaining:6,nextOffset:5696,blocker:null,inspectionHash:hash(n),assignmentWrites:0,legalVacancyVerified:0};
 let addresses=new Set();
 const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>({...body})});
 const fetcher=async(url,opt={})=>{
  if(opt.method!=='POST'){
   gets++;if(gets===3){if(failure==='network')throw Error('fixture network');if(failure==='malformed')return response({ok:true,registered:state.registered});return response({ok:false,code:'fixture-unavailable'},503)}return response(state)
  }
  posts++;const q=JSON.parse(opt.body);assert.equal(q.op,'register-next-addresses');assert.equal(q.inspectionHash,state.inspectionHash);
  const count=Math.min(2,state.remaining);
  for(let i=0;i<count;i++){const address=state.registered+i;assert(!addresses.has(address));addresses.add(address)}
  writes+=count;state={...state,registered:state.registered+count,remaining:state.remaining-count,nextOffset:state.remaining===count?null:state.nextOffset,inspectionHash:hash(++n)};
  if(posts===1)throw Error('fixture response lost after commit');
  return response(state)
 };
 vm.runInNewContext(addressInventoryPanel,{document:{querySelector:k=>dom[k]},fetch:fetcher});await flush();assert.equal(dom['#start'].disabled,false);
 await dom['#start'].onclick();assert.equal(posts,1);assert.equal(writes,2);assert.equal(gets,3);assert.equal(state.registered,5739);assert.equal(dom['#start'].disabled,true);assert.match(dom['#progress'].textContent,/未经核验/);assert.match(dom['#message'].textContent,/未核实/);
 await dom['#inspect'].onclick();await flush();assert.equal(dom['#start'].disabled,false);assert.match(dom['#progress'].textContent,/5739/);
 await dom['#start'].onclick();assert.equal(posts,3);assert.equal(writes,6);assert.equal(addresses.size,6);assert.equal(gets,5);assert.equal(state.registered,5743);assert.match(dom['#message'].textContent,/全部完成/);
 console.log(JSON.stringify({failure,gets,posts,writes,unique:addresses.size,pass:true,productionWrites:0}));
}
