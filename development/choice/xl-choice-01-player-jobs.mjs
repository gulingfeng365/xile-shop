// Original authenticated player recruitment packet, not generated-NPC choice.
// The original apply immediately employs a player and has no quote/terms CAS;
// this adapter is deliberately read-only and cannot call either writer.
import {address,frontage,baseFirms,cities,industries,jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {destinationSearchTerm} from '../../site/city2d-destination-search.js';
import {requirements} from '../../site/city2d-schools.js';
import {inCustody} from '../../site/city2d-law.js';
import {createChoiceReader,choiceReadAuthority} from './xl-choice-01-core.mjs';
export const playerJobsAuthority=Symbol('original authenticated player recruitment owner');
export const originalPlayerJobsQuery='original-player-registered-jobs-v1';
const key=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=180;
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const same=(a,b)=>!!a&&!!b&&['epochId','worldVersion','worldMs','regionId','actorScope','motionMs','clockRevision'].every(k=>a[k]===b[k]);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const caseTerms=p=>Array.isArray(p.cases)?p.cases.map(c=>[c.id,c.boss,c.agent,c.result]):null;
function scopeValid(r,scope){
 const p=r?.packet,role=r?.role;
 if(r?.source!=='original-player-recruitment-packet-v1'||r.authorized!==true||!same(r.scope,scope)||!key(r.ownerReceipt)||!key(r.version)||!key(r.originId)||!nat(r.expiresAt)||r.expiresAt<=scope.worldMs||
    !nat(r.city)||cities[r.city]?.id!==scope.regionId||p?.now!==scope.worldMs||!Array.isArray(p.firms)||p.firms.length<baseFirms||p.firms.length>65536||
    !nat(r.totalFirmCount)||r.totalFirmCount!==p.firms.length||!Array.isArray(r.firmIndices)||r.firmIndices.length>4096||new Set(r.firmIndices).size!==r.firmIndices.length||
    !p.me||role?.authorityVerified!==true||role.sessionVerified!==true||role.actorScope!==scope.actorScope)return false;
 if(role.kind==='isolated-native-preview')return p.preview===true&&key(role.originalActorId);
 return role.kind==='formal-original-role'&&p.preview===false&&key(role.cid)&&nat(role.generation)&&role.generation>0&&p.me.cid===role.cid&&p.me.generation===role.generation;
}
function readTerms(r,scope){
 const p=r.packet,indices=[],rows=[];
 // All original firm positions in the authenticated native packet, including
 // closed/sealed and the registered additional firms, not a directory sample.
 let complete=r.complete===true;
 for(let i=0;i<p.firms.length;i++){
  const f=p.firms[i];
  if(!f||!nat(f.city)||!cities[f.city]||!nat(f.sector)||f.sector>=12){complete=false;continue}
  if(i<baseFirms&&(f.city!==Math.floor(i/12)||f.sector!==i%12)){complete=false;continue}
  if(f.city!==r.city)continue;
  indices.push(i);
  rows.push({index:i,city:f.city,sector:f.sector,name:f.name,form:f.form??null,positions:f.positions??null,
   organization:{privateOwner:f.privateOwner??null,registry:f.registry??null,collective:f.collective??null,ownership:f.ownership??null},
   sites:f.sites??null,open:f.open,hiring:f.hiring,sealed:f.sealed,cash:f.cash,staff:f.staff,reputation:f.reputation});
 }
 const expected=new Set(indices);
 if(r.firmIndices.some(i=>!nat(i)||!expected.has(i)))return null;
 if(indices.length!==r.firmIndices.length)complete=false;
 const me=p.me;
 return {complete,indices,rows,role:r.role,scope,ownerReceipt:r.ownerReceipt,version:r.version,originId:r.originId,expiresAt:r.expiresAt,totalFirmCount:r.totalFirmCount,
  requested:[...r.firmIndices].sort((a,b)=>a-b),player:{firm:me.firm,role:me.role,work:me.work,review:me.review,certificates:me.certificates,xp:me.xp,training:me.training,students:me.students?.self?.diplomas??[],custody:!!inCustody(me.armory?.case),hasIncident:!!me.incident,suspended:me.suspended,running:me.effort?.running===true},cases:caseTerms(p)};
}
function firmDoors(f,i){
 if(i<baseFirms)return [address(f.city,f.sector).id];
 return Array.isArray(f.sites)&&f.sites.length>0&&f.sites.every(nat)&&new Set(f.sites).size===f.sites.length?f.sites.map(n=>frontage(f.city,n).id):[];
}
function routeTerms(x){return x?{authorityVerified:x.authorityVerified,scope:x.scope,ownerReceipt:x.ownerReceipt,proofId:x.proofId,firmIndex:x.firmIndex,roleIndex:x.roleIndex,originId:x.originId,doorId:x.doorId,currentVerified:x.currentVerified,metres:x.metres,commuteMs:x.commuteMs}:null}
function routeVerified(p,r,scope,firm,role,doors){
 return p?.authorityVerified===true&&same(p.scope,scope)&&p.ownerReceipt===r.ownerReceipt&&key(p.proofId)&&p.firmIndex===firm&&p.roleIndex===role&&p.originId===r.originId&&doors.includes(p.doorId)&&p.currentVerified===true&&typeof p.metres==='number'&&Number.isFinite(p.metres)&&p.metres>=0&&nat(p.commuteMs)&&(p.metres===0?p.doorId===p.originId&&p.commuteMs===0:p.doorId!==p.originId&&p.commuteMs>0);
}
function guard(f,i,k,p){
 const me=p.me,j=jobAt(f,k);
 if(!j||!key(j.title)||!nat(j.pay)||!nat(j.requires))return null;
 if(f.open===false||f.hiring===false||f.sealed===true||nat(f.sealed)&&f.sealed>0)return {state:'unavailable',reason:'original-player-firm-not-hiring',j};
 if(f.open!==true||f.hiring!==true||!(f.sealed===false||f.sealed===0))return {state:'unknown',reason:'original-player-firm-status-unverified',j};
 if(!Array.isArray(f.staff)||!f.staff.every(v=>nat(v)&&v<5)||new Set(f.staff).size!==f.staff.length)return {state:'unknown',reason:'original-player-roster-unverified',j};
 if(f.staff.includes(k))return {state:'unavailable',reason:'original-player-role-occupied',j};
 if(inCustody(me.armory?.case)||me.incident||me.suspended===true)return {state:'unavailable',reason:'original-player-current-status-blocked',j};
 if(me.suspended!==false||!p.preview&&me.effort?.running===true)return {state:'unknown',reason:'original-player-current-status-unverified',j};
 if(!(me.firm===null&&me.role===null||nat(me.firm)&&nat(me.role)&&me.role<5&&Array.isArray(p.firms[me.firm]?.staff)&&p.firms[me.firm].staff.includes(me.role)))return {state:'unknown',reason:'original-player-departure-unverified',j};
 if(!Array.isArray(me.review)||!Array.isArray(p.cases)||!(me.work===null||typeof me.work==='object'))return {state:'unknown',reason:'original-player-departure-unverified',j};
 if(me.work||me.review.length||p.cases.some(c=>!c.result&&(c.boss===true||c.agent===true)))return {state:'unavailable',reason:'original-player-departure-blocked',j};
 let exam;
 try{exam=requirements(f,k,me)}catch{return {state:'unknown',reason:'original-player-qualification-unverified',j}}
 if(!nat(exam?.pass))return {state:'unknown',reason:'original-player-qualification-unverified',j};
 if(!j.requires&&exam.pass>0&&!me.certificates?.[i+'-'+k])return {state:'unavailable',reason:'original-player-exam-required',j};
 if(j.requires){
  const xp=me.xp?.[i]??0,training=me.training?.[i]??0;
  if(!nat(xp)||!nat(training)||!nat(f.reputation))return {state:'unknown',reason:'original-player-qualification-unverified',j};
  if(me.firm!==i||xp+training<j.requires||f.reputation<50)return {state:'unavailable',reason:'original-player-appointment-required',j};
 }
 if(!nat(f.cash))return {state:'unknown',reason:'original-player-wage-budget-unverified',j};
 if(f.cash<j.pay)return {state:'unavailable',reason:'original-player-wage-budget-insufficient',j};
 return {state:'available',reason:'original-player-application-review-only',j};
}
export function createOriginalPlayerJobsReader({readOwnerSnapshot,readCommuteProof}={},authority){
 if(authority!==playerJobsAuthority||typeof readOwnerSnapshot!=='function'||typeof readCommuteProof!=='function')throw Error('original player recruitment and commute read owners required');
 async function collect({domain,scope,query,signal},target=null){
  if(domain!=='jobs'||!key(query)||query.length>80||!key(scope?.actorScope)||signal?.aborted)return null;
  const all=query===originalPlayerJobsQuery||query==='全部',term=all?'':destinationSearchTerm(query);if(!all&&!term)return null;
  const read=()=>readOwnerSnapshot({scope,query,signal}),r=await read();if(!scopeValid(r,scope))return null;
  const first=readTerms(r,scope);if(!first)return null;
  const options=[],readRoutes=[],firmTerms=new Map(first.rows.map(x=>[x.index,x]));
  for(const i of first.requested){
   const f=r.packet.firms[i],doors=firmDoors(f,i);if(!key(f.name))first.complete=false;
   for(let k=0;k<5;k++){
    if(signal?.aborted)return null;const id='player-job:'+i+':'+k;if(target!==null&&target!==id)continue;
    const g=guard(f,i,k,r.packet);if(!g){first.complete=false;continue}
    if(term&&![f.name,g.j.title,industries[f.sector].name,f.name+' · '+g.j.title].some(v=>destinationSearchTerm(v).includes(term)))continue;
    let route=null;if(g.state==='available'&&doors.length){const req={scope,ownerReceipt:r.ownerReceipt,firmIndex:i,roleIndex:k,originId:r.originId,doorIds:doors,signal};route=await readCommuteProof(req);readRoutes.push({req,terms:routeTerms(route)});}
    const known=routeVerified(route,r,scope,i,k,doors);
    const version=await hash([r.version,r.ownerReceipt,firmTerms.get(i),first.player,first.cases,g,routeTerms(route),scope,query]);
    options.push({id,version,source:'original-player-recruitment-packet-v1',label:((key(f.name)?f.name:'原单位 '+i)+' · '+g.j.title).slice(0,180),scope,updatedAt:scope.worldMs,expiresAt:r.expiresAt,availability:g.state,reason:g.reason,
      routeStatus:known?'current-verified':'unverified',metrics:{wage:g.j.pay,workMs:shiftMs,commuteMetres:known?route.metres:null,commuteMs:known?route.commuteMs:null}});
   }
  }
  for(const {req,terms} of readRoutes){if(signal?.aborted||!eq(routeTerms(await readCommuteProof(req)),terms))return null}
  if(signal?.aborted)return null;const latest=await read();if(!scopeValid(latest,scope))return null;
  const final=readTerms(latest,scope);if(signal?.aborted||!final||!eq({...first,complete:final.complete},final))return null;
  return {authorized:true,scope,query,complete:target===null&&first.complete&&final.complete,version:await hash([r.version,first.indices,scope,query]),options};
 }
 return Object.freeze({reader:createChoiceReader({readSnapshot:collect,readCurrentOption:async q=>{const r=await collect(q,q.id);return r?{authorized:true,option:r.options.find(o=>o.id===q.id)}:null}},choiceReadAuthority)});
}
