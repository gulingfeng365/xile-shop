// Calculation only. A trusted authority must resolve and prove the law before invocation.
import {levels} from '../civic/rules.mjs';
const TIERS=['federal','state','city','district'];
const ID=/^[\p{L}\p{N}][\p{L}\p{N}_.:-]{0,95}$/u;
const key=x=>typeof x==='string'&&ID.test(x)&&x.normalize('NFC')===x;
const nat=x=>Number.isSafeInteger(x)&&x>=0&&x<=200_000_000;
const require=(ok,why)=>{if(!ok)throw Error('chamber-seats:'+why);};
const order=(a,b)=>a<b?-1:a>b?1:0;
const METHODS=new Set(['dhondt-v1','sainte-lague-v1']);
const OFFICIAL_BALLOT_FORMAT='one-of-two-v1';
export function deriveChamberSeats({law,tally,slates,independents}={}){
 require(law?.approved===true&&key(law.version)&&METHODS.has(law.partyMethod)
  &&law.independentMethod==='highest-votes-v1'&&law.tieMethod==='leave-unresolved-v1'
  &&law.ballotFormat===OFFICIAL_BALLOT_FORMAT&&law.playerWeight===1&&law.politicalNpcWeight===1,'actual-approved-law-required');
 require(tally?.phase==='counted-awaiting-certification'&&key(tally.id)&&tally.ruleVersion===law.version
   &&tally.ballotFormat===law.ballotFormat&&key(tally.scopeId),'law-tally-mismatch');
 const tier=TIERS.indexOf(tally.tier);
 require(tier>=0,'unknown-chamber-tier');
 const {seats,reserved}=levels[tier];
 require(law.tier===tally.tier&&law.scopeId===tally.scopeId&&law.seats===seats&&law.independentSeats===reserved,'wrong-scope-quota');
 require(Array.isArray(slates)&&slates.length<=10_000&&Array.isArray(independents)&&independents.length<=10_000,'invalid-candidates');
 const voters=new Set(), nominations=new Set(), parties=new Map(), people=new Map();
 const add=(x)=>{require(key(x?.nominationId)&&key(x?.candidateId)&&!nominations.has(x.nominationId)&&!voters.has(x.candidateId),'duplicate-nominee');
    nominations.add(x.nominationId);voters.add(x.candidateId);return Object.freeze({nominationId:x.nominationId,candidateId:x.candidateId});};
 for(const s of slates){
  require(key(s?.id)&&!parties.has(s.id)&&Array.isArray(s.candidates)&&s.candidates.length>0&&s.candidates.length<=500,'invalid-slate');
  parties.set(s.id,{id:s.id,list:s.candidates.map(add),votes:0,quota:0});
 }
 for(const x of independents){const entry=add(x);people.set(entry.nominationId,{...entry,votes:0});}
 const seen=new Set(), laneVotes={player:{party:0,independent:0},npc:{party:0,independent:0}};
 require(Array.isArray(tally.choices)&&tally.choices.length<=40_000,'invalid-tally');
 for(const x of tally.choices){
   require(Object.hasOwn(laneVotes,x.source)&&['party','independent'].includes(x.lane)&&nat(x.votes)&&x.votes>0,'invalid-choice');
   const tuple=JSON.stringify([x.source,x.lane,x.choice]);
   require(!seen.has(tuple),'duplicate-choice');
   seen.add(tuple);
   const item=(x.lane==='party'?parties:people).get(x.choice);
   require(item,'unknown-choice');
   item.votes+=x.votes;laneVotes[x.source][x.lane]+=x.votes;
   require(nat(item.votes)&&nat(laneVotes[x.source][x.lane]),'vote-overflow');
 }
 for(const source of Object.keys(laneVotes)){
   const c=tally.source?.[source], {party,independent}=laneVotes[source];
   require(nat(c?.cast)&&party<=c.cast&&independent<=c.cast&&party+independent>=c.cast
     &&(law.ballotFormat==='dual-lane-v1'||party+independent===c.cast),'turnout-mismatch');
 }
 const divisor=q=>BigInt(law.partyMethod==='dhondt-v1'?q+1:2*q+1);
 let open=seats-reserved,pendingParty=0;const partyTie=[];
 while(open){
   let best=[];
   for(const v of parties.values()){
     if(!v.votes)continue;
     const prior=best[0];
     const d=prior?BigInt(v.votes)*divisor(prior.quota)-BigInt(prior.votes)*divisor(v.quota):1n;
     if(d>0n)best=[];
     if(d>=0n)best.push(v);
   }
   if(!best.length)break;
   if(best.length>open){pendingParty=open;partyTie.push(...best.map(x=>x.id).sort(order));break;}
   for(const t of best)t.quota++;
   open-=best.length;
 }
 let pendingIndependent=0;const ind=[],independentTie=[];
 const ranked=[...people.values()].filter(x=>x.votes>0).sort((a,b)=>b.votes-a.votes||order(a.nominationId,b.nominationId));
 for(let i=0;i<ranked.length&&ind.length<reserved;){
   let end=i+1;while(end<ranked.length&&ranked[end].votes===ranked[i].votes)end++;
   if(end-i>reserved-ind.length){pendingIndependent=reserved-ind.length;independentTie.push(...ranked.slice(i,end).map(x=>x.nominationId));break;}
   ind.push(...ranked.slice(i,end));i=end;
 }
 const partyResults=[...parties.values()].sort((a,b)=>order(a.id,b.id)).map(({id,votes,quota,list})=>({id,votes,quota,seated:list.slice(0,quota)}));
 const elected=ind.length+partyResults.reduce((n,x)=>n+x.seated.length,0);
 return {scopeId:tally.scopeId,contestId:tally.id,lawVersion:law.version,seats,independentReserved:reserved,
   party:partyResults,independent:ind,vacant:seats-elected,ties:{partySeats:pendingParty,partySlateIds:partyTie,
   independentSeats:pendingIndependent,independentNominationIds:independentTie},certified:false};
}
