// Original city2d-home-market-bank fixture pattern: real native housing owner,
// original processWorld CAS, SQLite receipt/bank triggers; isolated actors only.
import assert from 'node:assert/strict';
import {sandbox,guest} from '../society/preview.mjs';
import {processWorld} from '../society/worker.mjs';
import {readState} from '../society/storage.mjs';
import {homeTerm,homeMarketView} from '../society/home-market.mjs';
import {shiftMs} from '../../site/city2d-jobs.js';
import {projectNativeHousing,choiceNativeHousingAuthority as H} from './xl-choice-01-native-housing.mjs';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
const operation=query=>query==='fixture-rent'?'rent':query==='fixture-buy'?'buy':null;
export const id=(unit,op)=>'native-home:'+unit+':'+op;
export async function fixture(t,{deposit=100000}={}){
 const env=sandbox();t.after(()=>env.db.close());env.SOCIETY_HOME_MARKET='isolated';
 let now=3600000;env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:now,rate:50});
 const user=await guest(env.db,deposit),rivals=await Promise.all(Array.from({length:4},()=>guest(env.db,100000)));
 const visit=(p,command)=>processWorld(env,p.id,command);
 // Persist each current test role through original no-value stride command.
 for(const [i,p] of [user,...rivals].entries())await visit(p,{type:'stride',run:false,request:'choice-home-init-'+i});
 const state=async()=>readState(env.XILE_DB);
 const balance=p=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(p.id).deposit;
 const debits=p=>env.db.prepare('SELECT request_id,delta,command FROM society_receipts WHERE actor=? AND delta<0 ORDER BY version').all(p.id);
 const currentScope=r=>({epochId:'explicit-native-housing-fixture',worldVersion:r.version,worldMs:r.state.now,regionId:'city-0'});
 const cache=new Map();
 async function options(query){
  const op=operation(query);
  if(!op)return {ok:false,complete:false,options:[]};
  const packet=await visit(user),r=await state(),scope=currentScope(r);
  const owner={authorityVerified:true,scope,actorId:user.id,mode:'isolated-original-native'};
  // In this isolated original-native fixture, all native rights are in the
  // original state; exact same homeMarketView and private inventory is the
  // authority. Do not supply this proof mode for production formal rights.
  const view=homeMarketView(r.state,user.id);
  assert.deepEqual(packet.homeMarket,view);
  const rights={...owner,tick:r.state.tick,city:0,complete:true,verifiedAvailableUnits:view.quotes.filter(x=>x[0]<30).map(x=>x[0])};
  const data=projectNativeHousing({scope,state:r.state,owner,verifiedRights:rights,city:0,operation:op,expiresAt:scope.worldMs+1000},H);
  assert(data.ok);
  for(const o of data.options){const unit=Number(o.id.split(':')[1]),quote=view.quotes.find(q=>q[0]===unit);assert.equal(o.metrics.totalCost,quote[op==='rent'?1:2]);cache.set(o.id+'|'+o.version,{unit,op,price:o.metrics.totalCost,revision:view.revision,scope})}
  return {...data,scope,view,rights,owner,r};
 }
 const reader=createChoiceReader({
  readSnapshot:async({domain,query})=>{const p=await options(query);return {authorized:domain==='housing'&&p.ok,scope:p.scope,query,version:'native-home-'+p.scope?.worldVersion,complete:p.complete,options:p.options}},
  readCurrentOption:async({domain,query,id})=>{const p=await options(query);return {authorized:domain==='housing'&&p.ok,option:p.options.find(o=>o.id===id)}}
 },choiceReadAuthority);
 let hook=null,attempted=[];
 const api={readScope:async()=>{await visit(user);return currentScope(await state())},searchOptions:q=>reader.search(q,choiceReadAuthority),getOptionDetails:q=>reader.getOptionDetails(q,choiceReadAuthority),validateSelection:q=>reader.validateSelection(q,choiceReadAuthority),
 confirmSelection:async({id,version,scope})=>{
  const offer=cache.get(id+'|'+version);if(!offer||offer.scope.worldVersion!==scope.worldVersion)return {status:'owner-declined'};
  const h=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id+'|'+version))),x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
  const request='choice-home-'+h,body={type:'homeMarket',op:offer.op,unit:offer.unit,price:offer.price,request,revision:offer.revision};
  if(hook){const f=hook;hook=null;await f()}
  try{const result=await visit(user,body);attempted.push({body,ok:true});const receipt=env.db.prepare('SELECT request_id,delta FROM society_receipts WHERE actor=? AND request_id=?').get(user.id,request);assert.equal(receipt.delta,-offer.price);return {status:'owner-confirmed',receipt:receipt.request_id,result}}
  catch(e){attempted.push({body,ok:false,message:String(e?.message)});return {status:'owner-declined'}}
 }};
 const c=createChoiceInteraction({api,storageKey:'native-housing-fixture-role',initialQueries:{housing:'fixture-rent'},limit:100});c.setDomain('housing');
 async function rentOrBuy(p,unit,op='rent'){
  const v=await visit(p),quote=v.homeMarket.quotes.find(q=>q[0]===unit);assert(quote);
  const body={type:'homeMarket',op,unit,price:quote[op==='rent'?1:2],request:'fixture-direct-'+crypto.randomUUID(),revision:v.homeMarket.revision};
  const receipt=await visit(p,body);return {receipt,body};
 }
 return {env,c,user,rivals,state,balance,debits,attempted,visit,rentOrBuy,options,advance:async time=>{now=time;await visit(user)},beforeSubmit:f=>{hook=f}};
}
