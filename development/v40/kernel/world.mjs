/*
 * Pure, synchronous ECS slice. No Date.now(), timers, accounts or model calls.
 * In a browser this is a non-authoritative sandbox. Service callers supply only
 * trusted identity and the G35 database snapshot; see sqlite.mjs.
 */
import {closedWorldPeriods} from './g35/_world-clock.js';
export const people = Object.freeze([
  {uid:'fixture-uid',cid:'fixture-cid',name:'玩家',role:'player'},
  {uid:'NPC-148',cid:'cid:NPC-148',name:'周栗',role:'manager'},
  {uid:'NPC-150',cid:'cid:NPC-150',name:'乔粒',role:'clerk'},
  {uid:'NPC-001',cid:'cid:NPC-001',name:'岚见',role:'customer'}
].map(Object.freeze));
export const places = Object.freeze(['home','street','stockroom','shop','school','bus','bank']);
const check=(flag,code)=>{if(!flag)throw new Error(code)};
function validateSnapshot(s){
  check(s&&[s.worldMs,s.dayIndex,s.weekIndex,s.serverMs,s.rate,s.revision,s.anchorWorldMs,s.anchorServerMs].every(v=>Number.isSafeInteger(v)&&v>=0)
    &&s.offsetMinutes===480&&s.revision>=1&&s.rate>=1&&s.rate<=1000
    &&s.worldMs<=253402271999999&&s.serverMs>=s.anchorServerMs
    &&s.worldMs===s.anchorWorldMs+(s.serverMs-s.anchorServerMs)*s.rate
    &&s.dayIndex===Math.floor((s.worldMs+28800000)/86400000)
    &&s.weekIndex===Math.floor((s.dayIndex+3)/7),'invalid_clock_snapshot');
}
const cidPattern=/^[a-zA-Z0-9_:.-]{1,64}$/;
export function createWorld(snapshot,roster=people){
  validateSnapshot(snapshot);
  check(Array.isArray(roster)&&roster.length>0,'empty_roster');
  const w={format:1,startWorldMs:snapshot.worldMs,lastWorldMs:snapshot.worldMs,
    firstDay:snapshot.dayIndex,throughDay:snapshot.dayIndex-1,
    identity:{},position:{},carry:{},deliveries:{},behavior:{},
    stock:{stockroom:90,shop:0},events:[],requests:{}};
  for(const p of roster){
    check(typeof p?.uid==='string'&&cidPattern.test(p.uid)&&typeof p?.cid==='string'
      &&cidPattern.test(p.cid)&&!(p.cid in w.identity)&&typeof p.name==='string'
      &&['manager','clerk','customer','player'].includes(p.role),'invalid_actor');
    w.identity[p.cid]={uid:p.uid,cid:p.cid,name:p.name,role:p.role};
    w.position[p.cid]=p.role==='player'?'home':'shop';
    w.carry[p.cid]=0;w.deliveries[p.cid]=0;
    if(p.role==='clerk')w.behavior[p.cid]='restock';
  }
  return w;
}
function emit(w,e){
  const event=Object.freeze({seq:w.events.length+1,...e});
  w.events.push(event);w.lastWorldMs=e.worldMs;
  return event;
}
const legalHop=(from,to)=>places.includes(to)&&
  (from===to||from==='street'||to==='street'||
  (from==='shop'&&to==='stockroom')||(from==='stockroom'&&to==='shop'));
function step(w,actorCid,action,to,worldMs,id,period){
  const from=w.position[actorCid],qty=w.carry[actorCid];
  check(worldMs>=w.lastWorldMs,'clock_reversed');
  check(Number.isInteger(qty)&&Object.hasOwn(w.identity,actorCid),'unknown_actor');
  if(action==='move'){
    check(legalHop(from,to),'visit_street_first');
    w.position[actorCid]=to;
  }else if(action==='collect'){
    check(from==='stockroom','collect_only_in_stockroom');
    check(qty===0,'already_carrying');
    check(w.stock.stockroom>0,'no_stock');
    w.stock.stockroom--;w.carry[actorCid]++;
  }else if(action==='deliver'){
    check(from==='shop','deliver_only_at_shop');
    check(qty===1,'nothing_to_deliver');
    w.carry[actorCid]--;w.stock.shop++;w.deliveries[actorCid]++;
  }else throw new Error('unknown_action');
  return emit(w,{id,worldMs,period,actorCid,action,from,to:w.position[actorCid],
    carry:w.carry[actorCid],stockroom:w.stock.stockroom,shop:w.stock.shop});
}
// Idempotency is scoped to the actor and does not depend on the rate revision.
export function act(w,cmd,snapshot){
  validateSnapshot(snapshot);
  check(cmd&&typeof cmd==='object'&&Object.keys(cmd).every(k=>['actorCid','action','to','requestId'].includes(k)),'unsupported_command_field');
  const {actorCid,action,to,requestId}=cmd;
  check(typeof actorCid==='string'&&Object.hasOwn(w.identity,actorCid)&&w.identity[actorCid].role==='player','player_required');
  check(typeof requestId==='string'&&cidPattern.test(requestId),'invalid_request_id');
  check(action==='move'?typeof to==='string':to===undefined,'invalid_destination');
  const id='request/'+actorCid+'/'+requestId;
  if(Object.hasOwn(w.requests,id)){
    const seen=w.events[w.requests[id]];
    check(seen.action===action&&(action!=='move'||seen.to===to),'request_id_conflict');
    return seen;
  }
  check(w.throughDay===snapshot.dayIndex-1,'settle_closed_days_first');
  const e=step(w,actorCid,action,to,snapshot.worldMs,id,null);
  w.requests[id]=e.seq-1;
  return e;
}
// One deterministic sequence per closed local game day. The condition is
// evaluated against stock *after* any previously committed manual actions.
const routines={
  restock(w,cid){
    if(w.stock.stockroom===0)return [];
    check(w.position[cid]==='shop'&&w.carry[cid]===0,'unexpected_clerk_state');
    return [['move','stockroom'],['collect'],['move','shop'],['deliver']];
  }
};
export function settle(w,snapshot,maxDays=32){
  validateSnapshot(snapshot);
  check(snapshot.worldMs>=w.lastWorldMs,'clock_reversed');
  const periods=closedWorldPeriods(snapshot,'day',w.throughDay,maxDays);
  const first=w.events.length;
  for(const {index,endWorldMs} of periods){
    for(const cid of Object.keys(w.behavior).sort()){
      let i=0;
      for(const [action,to] of routines[w.behavior[cid]](w,cid)){
        step(w,cid,action,to,endWorldMs,'routine/'+cid+'/'+index+'/'+i++,index);
      }
    }
    emit(w,{id:'settled/day/'+index,worldMs:endWorldMs,period:index,actorCid:null,action:'close_day'});
    w.throughDay=index;
  }
  return {closed:periods.length,remaining:snapshot.dayIndex-w.throughDay-1,events:w.events.slice(first)};
}
