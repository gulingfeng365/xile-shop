// Independent synthetic counter, not a real bank or loan approval. Uses the
// existing map/duty engine; all small exercise ledgers are private and isolated.
import {address,industries} from '../../site/city2d-jobs.js';
import {identity,locate} from '../../site/city2d-routine.js';
import {width,originY} from '../../site/city2d-region.js';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {readLocalResidentEvidence} from './world63-occupation-local-identity.mjs';
import {civicWorksite,scheduleIntent} from './world63-occupation-duty-scene.mjs';

export const realm='world63:pop-finance:yunbu:v1';
const city=1,sector=3,adr=address(city,sector),room=adr.id+':1',exit=[420,490];
const spec={teller:['local-10633-10692-0',[420,250]],applicant:['local-10633-10693-0',[420,290]]};
const accounts={normal:realm+':account:01',other:realm+':account:02'};
const fee=3,opening=100,shift=[{startMinute:480,durationMinutes:240}];
const vouchers=Object.freeze({match:Object.freeze({account:accounts.normal,entries:['opening-credit','sample-credit','sample-debit'],reportedClosing:95}),
 mismatch:Object.freeze({account:accounts.normal,entries:['opening-credit','sample-credit','sample-debit'],reportedClosing:97}),
 wrongOwner:Object.freeze({account:accounts.other,entries:[],reportedClosing:12}),
 duplicateLine:Object.freeze({account:accounts.normal,entries:['opening-credit','sample-credit','sample-credit','sample-debit'],reportedClosing:120})});
const marker="(SELECT count(*) FROM finance_pilot_marker)=1 AND EXISTS(SELECT 1 FROM finance_pilot_marker WHERE realm=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view','trigger') AND NOT (type='table' AND (name IN ('finance_pilot_marker','finance_pilot_head') OR lower(name) IN ('_cf_metadata','_cf_kv') OR name GLOB 'sqlite_*')))";
export const financeSchema="CREATE TABLE finance_pilot_marker(realm TEXT PRIMARY KEY,mode TEXT NOT NULL); CREATE TABLE finance_pilot_head(realm TEXT PRIMARY KEY REFERENCES finance_pilot_marker(realm),rev INTEGER NOT NULL CHECK(rev>=0),body TEXT NOT NULL CHECK(json_valid(body)));";
const no=reason=>({ok:false,formal:false,reason});
const at=(p,k)=>p.phase==='arrived'&&p.crossedDoors===2&&p.walked>0&&p.room===room&&p.position.every((v,i)=>v===spec[k][1][i]);
function person(map,k){
 const [localId,goal]=spec[k],e=readLocalResidentEvidence({city,localId});
 if(!e.ok||e.mapIdentity.student)return null;
 const rest=locate(map,identity(localId),e.routineProof.sampleWorldMs,[],{},false);
 if(!rest||rest.room!==e.home.room)return null;
 const door=map.at(adr.i*width,originY(adr.j)).stops[adr.id]?.slice(0,2);
 if(!door)return null;
 const start=[rest.x,rest.y],segments=[pilotScenePath(map,rest.room,city,start,exit),pilotScenePath(map,'street',city,e.home.door,door),pilotScenePath(map,room,city,exit,goal)];
 if(segments.some(v=>!v))return null;
 return {cid:realm+':'+localId+':g1',localId,city,generation:1,room:rest.room,position:start,segments,seq:0,segment:0,cursor:0,walked:0,waitMs:0,phase:'home-interior',crossedDoors:0,visitedRooms:[rest.room]};
}
function initial(){
 const map=pilotSceneMap(),site=civicWorksite(map,{city,sector,plotId:adr.id,floor:1}),teller=person(map,'teller'),applicant=person(map,'applicant');
 if(!site||!teller||!applicant||industries[sector].jobs[0].title!=='银行柜员')return null;
 return {teller,applicant,site:site.place,startMs:Date.UTC(2026,11,25,0),elapsed:0,attendance:null,seq:0,last:null,
 account:{id:accounts.normal,holder:applicant.cid,entries:[{id:'opening-credit',amount:opening},{id:'sample-credit',amount:25},{id:'sample-debit',amount:-30}]},office:{feeReceipts:[],minutes:0},cases:{}};
}
const balance=s=>s.account.entries.reduce((v,e)=>v+e.amount,0),fees=s=>s.office.feeReceipts.reduce((v,e)=>v+e.amount,0);
const projection=s=>({ok:true,formal:false,synthetic:true,currency:'联邦币',ledger:'synthetic-reconciliation-only',site:s.site,role:'银行柜员',seq:s.seq,attendance:s.attendance,
 people:Object.fromEntries(Object.keys(spec).map(k=>[k,{cid:s[k].cid,phase:s[k].phase,walkedMetres:s[k].walked/24,doors:s[k].crossedDoors}])),
 balance:balance(s),officeFees:fees(s),staffMinutes:s.office.minutes,accountEntries:s.account.entries,cases:s.cases});
function decide(s,p){
 if(p.account!==s.account.id||s.account.holder!==s.applicant.cid)return 'wrong-account-holder';
 if(new Set(p.entries).size!==p.entries.length)return 'duplicate-voucher-line';
 // Reconcile the exact immutable historical entries, excluding fees posted by
 // this exercise. Later service fees do not change historical closing.
 const history=s.account.entries.filter(e=>!e.id.startsWith('reconciliation-fee:'));
 if(p.entries.length!==history.length||p.entries.some((id,i)=>id!==history[i].id))return 'statement-reference-mismatch';
 return history.reduce((sum,e)=>sum+e.amount,0)!==p.reportedClosing?'closing-balance-mismatch':null;
}
export function financePilot(db){
 const sql=(s,...vs)=>db.prepare(s).bind(...vs),read=()=>sql('SELECT rev,body FROM finance_pilot_head WHERE realm=? AND '+marker,realm,realm).first();
 async function get(){const r=await read();return r?projection(JSON.parse(r.body)):no('uninitialized');}
 async function initialize(){if(!await sql('SELECT 1 AS ok WHERE '+marker,realm).first())return no('wrong-realm');if(await read())return get();
  const s=initial();if(!s)return no('map-or-person-unavailable');await sql('INSERT INTO finance_pilot_head SELECT ?,0,? WHERE '+marker+' ON CONFLICT(realm) DO NOTHING',realm,JSON.stringify(s),realm).run();return get();}
 async function action(q){
  if(!q||!['walk','sign-in','submit-statement','reconcile'].includes(q.op)||!Object.hasOwn(spec,q.actor)||!Number.isSafeInteger(q.rev)||q.rev<0||Object.keys(q).some(k=>!['op','actor','statement','rev'].includes(k)))return no('invalid-request');
  if(q.op==='walk'||q.op==='sign-in'){if(q.statement!==undefined)return no('unexpected-statement');}
  else if(!Object.hasOwn(vouchers,q.statement))return no('unknown-statement');
  const r=await read();if(!r)return no('uninitialized');const s=JSON.parse(r.body),token=JSON.stringify([q.rev,q.op,q.actor,q.statement??null]);if(s.last===token)return {...projection(s),replayed:true};if(q.rev!==r.rev)return no('stale-revision');
  const now=s.startMs+s.elapsed,sh=scheduleIntent(shift,0,now),k=q.actor;
  if(q.op==='walk'){
   if(s[k].phase==='arrived')return no('already-arrived');
   s[k]=pilotSceneAdvance(pilotSceneMap(),s[k],[s[k==='teller'?'applicant':'teller']],{worldMs:now,motionMs:s.elapsed});s.elapsed+=stepMs;
  }else if(q.op==='sign-in'){
   if(k!=='teller'||!sh?.scheduled||!at(s.teller,'teller')||s.attendance?.shift===sh.shiftStart)return no('cannot-check-in');
   s.attendance={cid:s.teller.cid,at:now,shift:sh.shiftStart,room};
  }else{
   if(!at(s.applicant,'applicant')||!at(s.teller,'teller')||!sh?.scheduled||s.attendance?.shift!==sh.shiftStart)return no('both-parties-and-duty-required');
   const kind=q.statement,id=realm+':case:'+kind,rec=s.cases[kind];
   if(q.op==='submit-statement'){
    if(k!=='applicant'||rec)return no('duplicate-or-wrong-applicant');
    s.cases[kind]={id,submittedBy:s.applicant.cid,at:now,state:'awaiting-reconciliation'};
   }else{
    if(k!=='teller'||!rec||rec.state!=='awaiting-reconciliation')return no('not-pending-or-wrong-worker');
    const finish=now+120000,end=scheduleIntent(shift,0,finish-1);
    if(!end?.scheduled||end.shiftStart!==sh.shiftStart)return no('not-enough-shift-time');
    const reason=decide(s,vouchers[kind])||(balance(s)<fee?'insufficient-exercise-funds':null);
    const feeId='reconciliation-fee:'+id;
    if(s.account.entries.some(e=>e.id===feeId)||s.office.feeReceipts.some(e=>e.id===feeId))return no('duplicate-ledger-reference');
    if(!reason){s.account.entries.push({id:feeId,amount:-fee});s.office.feeReceipts.push({id:feeId,amount:fee});}
    rec.state=reason?'returned':'verified-training-statement';rec.reason=reason;rec.staffCid=s.teller.cid;rec.finishedAt=finish;rec.staffMinutes=2;rec.fee=reason?0:fee;rec.grantsAnyFinancialRights=false;
    s.office.minutes+=2;s.elapsed+=120000;
   }
  }
  s.seq++;s.last=token;
  const w=await sql('UPDATE finance_pilot_head SET rev=?,body=? WHERE realm=? AND rev=? AND '+marker,s.seq,JSON.stringify(s),realm,r.rev,realm).run();
  return w.meta?.changes===1?projection(s):no('concurrent-update');
 }
 return Object.freeze({initialize,get,action});
}
