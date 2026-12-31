import assert from 'node:assert/strict';import vm from 'node:vm';
import {addressInventoryPanel} from '../development/society/world63-address-inventory-control.mjs';
const manifest='a'.repeat(64),hash=n=>n.toString(16).padStart(64,'0'),flush=()=>new Promise(r=>setImmediate(r));
async function setup(mode,{registered=5737,approved=true,offset=5696}={}){
 const dom=Object.fromEntries(['#message','#progress','#inspect','#start','#pause'].map(k=>[k,{disabled:k==='#start'||k==='#pause',textContent:''}]));
 let gets=0,posts=0,writes=0,seq=1,pending=false,release;const inflight=new Promise(r=>{release=r});
 let state={ok:true,scope:'address-only',manifestSha:manifest,approved,scopeHomes:5743,groupCount:90,registered,remaining:5743-registered,nextOffset:offset,blocker:null,inspectionHash:hash(seq),assignmentWrites:0,legalVacancyVerified:0};
 const update=z=>{state={...state,...z,inspectionHash:hash(++seq)};return {...state}};
 const response=(body,status=200)=>({ok:status>=200&&status<300,status,json:async()=>({...body})});
 const fetch=async(url,opt={})=>{
  if(opt.method!=='POST'){gets++;return response(state)}
  posts++;const q=JSON.parse(opt.body);assert.equal(q.inspectionHash,state.inspectionHash);
  if(q.op==='activate-address-only'){assert.equal(state.approved,false);return response(update({approved:true}))}
  assert.equal(q.op,'register-next-addresses');assert.equal(state.approved,true);
  if(mode==='stale'&&posts===2)return response({ok:false,code:'inspection-changed'},409);
  if(mode==='network'&&posts===1)throw Error('fixture network');
  if(mode==='pause'&&posts===1){pending=true;await inflight}
  if(mode==='no-progress'&&posts===1)return response(update({}));
  if(mode==='wrong-increment'&&posts===1)return response({...state,registered:state.registered+3,remaining:state.remaining-3,inspectionHash:hash(seq+1)});
  if(mode==='wrong-group'&&posts===1)return response({...state,registered:state.registered+1,remaining:state.remaining-1,nextOffset:state.nextOffset-64,inspectionHash:hash(seq+1)});
  if(mode==='wrong-scope'&&posts===1)return response({...state,manifestSha:'b'.repeat(64),registered:state.registered+1,remaining:state.remaining-1,inspectionHash:hash(seq+1)});
  if(mode==='same-hash'&&posts===1)return response({...state,registered:state.registered+1,remaining:state.remaining-1});
  const added=Math.min(2,state.remaining);writes+=added;const remain=state.remaining-added,blocker=mode==='activate'&&posts===3?'fixture-world-changed':null;
  return response(update({registered:state.registered+added,remaining:remain,nextOffset:remain===0?null:state.nextOffset,blocker}));
 };
 vm.runInNewContext(addressInventoryPanel,{document:{querySelector:k=>dom[k]},fetch});await flush();
 assert.equal(dom['#start'].disabled,false);
 return {dom,read:()=>({gets,posts,writes,state,pending}),release};
}
let f=await setup('normal');await f.dom['#start'].onclick();let v=f.read();assert.equal(v.gets,2);assert.equal(v.posts,3);assert.equal(v.writes,6);assert.equal(v.state.remaining,0);assert.match(f.dom['#message'].textContent,/全部完成/);
f=await setup('activate',{registered:0,approved:false,offset:0});await f.dom['#start'].onclick();v=f.read();assert.equal(v.gets,3);assert.equal(v.posts,3);assert.equal(v.writes,4);assert.equal(v.state.approved,true);
for(const mode of ['stale','network','no-progress','wrong-increment','wrong-group','wrong-scope','same-hash']){
 f=await setup(mode);await f.dom['#start'].onclick();v=f.read();assert.equal(v.gets,3,mode);assert.equal(v.posts,mode==='stale'?2:1,mode);assert.equal(v.writes,mode==='stale'?2:0,mode);assert.match(f.dom['#message'].textContent,/停止|刷新|核对/,mode);
}
f=await setup('pause');const inFlight=f.dom['#start'].onclick();await flush();assert.equal(f.read().pending,true);f.dom['#pause'].onclick();f.release();await inFlight;v=f.read();assert.equal(v.gets,3);assert.equal(v.posts,1);assert.equal(v.writes,2);assert.match(f.dom['#message'].textContent,/最后一批回执已核对/);
console.log(JSON.stringify({pass:true,execution:'exact generated panel JS Node VM, synthetic owner responses',normal:{gets:2,posts:3,writes:6},activate:true,denials:7,pauseAfterInflight:true,reconcileReadOnly:true,noBlindRetry:true,productionWrites:0}));
