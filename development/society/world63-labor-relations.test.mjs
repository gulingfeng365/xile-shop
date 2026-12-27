import test from 'node:test';
import assert from 'node:assert/strict';
import {create,act,RuleError} from './model.mjs';
import {newBlankPlayer} from './player-shape.mjs';
import {answerFor} from './test-applicant.mjs';
import {jobAt,shiftMs} from '../../site/city2d-jobs.js';
import {requirements} from '../../site/city2d-schools.js';
import {associationView} from './associations.mjs';
import {readState,writeState} from './storage.mjs';
import {sandbox} from './preview.mjs';
import {laborAct,laborView,advanceLabor,recordLaborCost,leaveLabor,onStrike,roleOnStrike,laborPay} from './world63-labor-relations.mjs';
import {advanceCareers,careerAct,careerView} from './world63-career-development.mjs';
import {laborPanel} from '../../site/city2d-labor-relations.js';

const owner='private-owner',a='private-first',b='private-second',c='private-third',other='private-observer';
const check=(ok,message)=>{if(!ok)throw new RuleError(message)};
function fixture(players=[a,b],system=false){
 const s=create(0);
 if(!system)act(s,owner,{type:'found',name:'银杏糕点',city:0,sector:6});
 const i=system?6:s.firms.length-1,f=s.firms[i];
 s.people[other]=newBlankPlayer();
 function hire(id,role){
  const p=s.people[id]??=newBlankPlayer();
  if(requirements(f,role,p).pass){
   act(s,id,{type:'exam',firm:i,role,op:'begin'});
   while(p.exam)act(s,id,{type:'exam',firm:i,role,op:'answer',...answerFor(p.exam.question,jobAt(f,role).duty)})
  }
  act(s,id,{type:'apply',firm:i,role})
 }
 players.forEach(hire);
 const post=(id,op,fields={})=>laborAct(s,id,{type:'labor',firm:i,op,round:f.round??0,revision:f.labor?.revision??0,...fields},check);
 const unit=id=>laborView(s,id,[f.city]).units.find(u=>u.firm===i);
 const step=()=>{s.now=++s.tick*shiftMs;advanceLabor(s)};
 const pay=role=>{
  const n=s.npcs[5*i+role],amount=jobAt(f,role).pay;
  f.cash-=amount;n.funds+=amount;
  recordLaborCost(s,f,amount,n,i);
  return n
 };
 return {s,i,f,post,hire,unit,step,pay}
}

test('only a current two-way appointment or a recent actual paid NPC gets a seat; expense observations never move cash',()=>{
 const {s,f,i,post,pay,unit}=fixture([a]);
 assert.equal(unit(a).workers,1);
 const before=f.cash;
 recordLaborCost(s,f,15);
 recordLaborCost(s,f,-6);
 assert.equal(f.cash,before);
 assert.equal(unit(owner).costs.today,9);
 assert.throws(()=>recordLaborCost(s,f,9,s.npcs[0],i));
 assert.throws(()=>recordLaborCost(s,f,2.1));
 const same=pay(0),peer=pay(1);
 peer.trust=85;
 assert.equal(unit(a).workers,2);
 post(a,'join');
 assert.equal(unit(a).total,2);
 const group=s.associations[0];
 assert.equal(group.circle,2);
 assert.equal(group.workplace,i);
 assert.deepEqual(group.members,[a]);
 assert.equal(group.npcCount,1);
 assert.equal(associationView(s,a).groups[0].member,true);
 assert.equal(f.cash,before-26);
 assert.equal(unit(owner).costs.today,35);
 assert(!unit(a).costs);
 assert.throws(()=>post(a,'join'));
 assert.throws(()=>post(other,'join'));
 assert.throws(()=>post(owner,'join'));
 assert.throws(()=>post(undefined,'join'));
 assert.throws(()=>post(a,'propose',{raise:2,actor:b}));
 assert.throws(()=>post(a,'propose',{raise:7}));
 same.generation=2;peer.generation=2;
 assert.equal(unit(a).workers,1);
 peer.generation=1;
 peer.cid='different';
 assert.equal(unit(a).workers,1);
 delete peer.cid;
 s.tick=6;
 assert.deepEqual(unit(owner).costs,{today:0,previous:35,maximum:4});
 s.tick=18;
 assert.equal(unit(a).workers,1);
 assert.throws(()=>post(a,'propose',{raise:2}));
 f.staff=[];
 assert.throws(()=>post(a,'leave'));
 assert.throws(()=>post(a,'join'))
});

test('a new employer quote requires a separate majority, locks to this ownership round and expires after 42 shifts',()=>{
 const {s,f,post,unit,step}=fixture();
 post(a,'join');post(b,'join');
 const balance=f.cash,rev=f.labor.revision;
 post(a,'propose',{raise:4});
 assert.throws(()=>post(b,'vote',{yes:true,revision:rev}));
 assert.throws(()=>post(a,'vote',{yes:true}));
 assert.throws(()=>post(b,'vote',{yes:1}));
 assert.throws(()=>post(owner,'accept'));
 post(b,'vote',{yes:true});
 assert.equal(unit(owner).dispute.stage,'talk');
 assert.throws(()=>post(a,'accept'));
 assert.throws(()=>post(owner,'counter',{raise:4}));
 post(owner,'counter',{raise:2});
 assert.equal(unit(a).dispute.canVote,true);
 assert.equal(unit(b).dispute.stage,'counter');
 assert.equal(laborPay(s,f,0,12),12);
 post(a,'vote',{yes:true});
 assert.throws(()=>post(a,'vote',{yes:true}));
 post(b,'vote',{yes:true});
 assert.equal(f.cash,balance);
 assert.equal(unit(a).until,42);
 assert.equal(laborPay(s,f,0,15),17);
 assert.equal(laborPay(s,f,4,28),30);
 assert.equal(laborPay(s,f,5,20),20);
 assert.throws(()=>post(owner,'accept'));
 assert.throws(()=>post(a,'propose',{raise:4}));
 post(a,'leave');
 assert.equal(laborPay(s,f,0,15),17);
 f.round=1;
 assert.equal(laborPay(s,f,0,15),15);
 f.round=0;
 s.tick=41;
 assert.equal(laborPay(s,f,0,15),17);
 step();
 assert.equal(laborPay(s,f,0,15),15);
 assert.match(unit(b).last,/到期/)
});

test('a strike blocks only consenting jobholders, not dissenters; employer acceptance restarts production',()=>{
 const {s,f,post,unit}=fixture([a,b,c]);
 for(const id of [a,b,c])post(id,'join');
 post(a,'propose',{raise:2});
 post(b,'vote',{yes:true});
 post(c,'vote',{yes:false});
 post(owner,'reject');
 assert.equal(unit(other).striking,2);
 assert.equal(onStrike(s,f,0,s.people[a]),true);
 assert.equal(onStrike(s,f,0,s.people[b]),false);
 assert.equal(onStrike(s,f,2,s.people[c]),false);
 assert.equal(roleOnStrike(s,f,0),true);
 assert.equal(roleOnStrike(s,f,2),false);
 assert(laborView(s,a).meStrike);
 assert(!laborView(s,c).meStrike);
 const before=JSON.stringify(s);
 for(const id of [other,owner,a]){
  const projected=JSON.stringify([laborView(s,id),associationView(s,id)]);
  assert(!/private-|votes|proof|certs|generation/.test(projected))
 }
 assert.equal(JSON.stringify(s),before);
 post(owner,'accept');
 assert.equal(roleOnStrike(s,f,0),false);
 assert.equal(laborPay(s,f,2,16),18)
});

test('a budget shortfall, missed deadline, failed ballot and expiry do not move pay or lock jobs indefinitely',()=>{
 const {s,f,post,step,unit}=fixture();
 post(a,'join');post(b,'join');post(a,'propose',{raise:4});
 for(let k=0;k<6;k++)step();
 assert(!unit(a).dispute);
 assert.throws(()=>post(a,'propose',{raise:2}));
 for(let k=0;k<6;k++)step();
 post(a,'propose',{raise:4});post(b,'vote',{yes:true});
 f.cash=200;f.debt=500;
 assert.throws(()=>post(owner,'accept'));
 assert.throws(()=>post(owner,'counter',{raise:1}));
 for(let k=0;k<6;k++)step();
 assert(onStrike(s,f,0,s.people[a]));
 assert.equal(unit(owner).striking,2);
 for(let k=0;k<3;k++)step();
 assert(!onStrike(s,f,0,s.people[a]));
 assert.equal(laborPay(s,f,1,14),14);
 assert.equal(f.cash,200);
 assert.equal(f.debt,500)
});

test('departure, staff replacement, recertification and closure invalidate old authorizations',()=>{
 const {s,f,post,unit,hire,step}=fixture();
 post(a,'join');post(b,'join');post(a,'propose',{raise:2});
 post(b,'vote',{yes:true});post(owner,'reject');
 leaveLabor(s,f,s.people[a]);
 act(s,a,{type:'quit'});
 assert(!unit(b).dispute);
 assert.throws(()=>post(a,'vote',{yes:true}));
 assert(!roleOnStrike(s,f,0));
 hire(c,0);
 assert.equal(unit(c).member,false);
 assert.throws(()=>post(c,'vote',{yes:true}));
 assert.throws(()=>post(owner,'accept'));
 post(c,'join');
 s.people[c].generation=2;
 assert.equal(unit(c).member,false);
 assert.throws(()=>post(c,'propose',{raise:1}));
 step();
 assert.deepEqual(s.associations[0].members,[b]);
 f.open=false;step();
 assert.equal(s.associations[0].members.length,0);
 assert.throws(()=>post(b,'join'))
});

test('paid NPCs can initiate negotiations; a private employer must decide and an autonomous employer respects its budget',()=>{
 const {s,f,pay,step,unit,post}=fixture([]);
 const paid=[pay(0),pay(1),pay(2)];
 f.violations=1;
 for(let k=0;k<6;k++)step();
 assert.equal(unit(owner).total,3);
 assert.equal(unit(owner).dispute.stage,'talk');
 assert.equal(s.associations.length,1);
 post(owner,'reject');step();
 assert(paid.every((p,r)=>onStrike(s,f,r,p)&&p.activity==='罢工'));
 assert(!roleOnStrike(s,f,4));
 post(owner,'accept');
 assert(paid.every(p=>p.activity!=='罢工'));
 assert.equal(laborPay(s,f,0,12),16);
 const otherWorld=fixture([a],true);
 otherWorld.pay(1);
 otherWorld.post(a,'join');otherWorld.post(a,'propose',{raise:1});otherWorld.step();
 assert.equal(otherWorld.unit(a).bonus,1);
 const broken=fixture([a],true);
 broken.pay(1);
 broken.post(a,'join');broken.post(a,'propose',{raise:1});
 broken.f.cash=20;broken.step();
 assert.equal(broken.unit(a).dispute.stage,'strike')
});

test('association, private votes and signed terms survive the existing world entity store and action buttons round-trip',async t=>{
 const {s,i,f,post}=fixture();
 post(a,'join');post(b,'join');post(a,'propose',{raise:1});
 const env=sandbox();
 t.after(()=>env.db.close());
 await env.XILE_DB.batch(writeState(env.XILE_DB,s,1));
 const {state,previous}=await readState(env.XILE_DB);
 let buttons=new Map();
 laborPanel({data:{labor:laborView(state,b),firms:state.firms,tick:state.tick},city:0,
  card:()=>({}),el(){},button(){},action:(_host,label,type,args)=>buttons.set(label,{type,...args})});
 assert(buttons.has('投赞成票'));
 laborAct(state,b,buttons.get('投赞成票'),check);
 const q=laborView(state,owner).units.find(x=>x.firm===i);
 laborAct(state,owner,{type:'labor',op:'accept',firm:i,round:q.round,revision:q.revision},check);
 await env.XILE_DB.batch(writeState(env.XILE_DB,state,2,previous));
 const {state:next}=await readState(env.XILE_DB);
 assert.equal(next.firms[i].cash,f.cash);
 assert.equal(laborPay(next,next.firms[i],0,12),13);
 assert.deepEqual(next.associations[0].members,[a,b]);
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM bank_accounts').get().n,0)
});

test('the counteroffer is rechecked against actual payroll and cash at the last vote',()=>{
 const {s,f,post,unit}=fixture();
 post(a,'join');post(b,'join');post(a,'propose',{raise:4});post(b,'vote',{yes:true});
 post(owner,'counter',{raise:2});
 post(a,'vote',{yes:true});
 const cash=f.cash;
 recordLaborCost(s,f,cash-30);
 assert.equal(unit(owner).costs.maximum,0);
 post(b,'vote',{yes:true});
 assert.equal(unit(owner).dispute.stage,'strike');
 assert.equal(laborPay(s,f,0,12),12);
 assert.equal(f.cash,cash)
});

test('membership requires the exact current worker, even on churn during the same shift',()=>{
 const {s,f,i,post,unit,hire}=fixture([a,b,c]);
 post(a,'join');post(b,'join');post(c,'join');post(a,'propose',{raise:1});
 s.people[b].suspended=true;
 leaveLabor(s,f,s.people[b]);
 act(s,c,{type:'quit'});
 s.people[b].suspended=false;
 act(s,b,{type:'quit'});
 hire(b,1);
 assert.equal(unit(b).member,false);
 assert.throws(()=>post(b,'vote',{yes:true}));
 assert.equal(unit(b).firm,i);
 f.staff.push(b);
 assert.throws(()=>post(b,'join'));
 assert.equal(unit(owner).workers,0)
});

test('a recently paid standby can negotiate and use the one employer-paid seat on a rest shift',()=>{
 const {s,i,f,pay,unit,post,step}=fixture([a]);
 const n=pay(1),school=s.firms[5];
 Object.assign(n,{activity:'在家休息',trust:86,skill:10,energy:60,xp:{[i]:1}});
 const quote=careerView(s,owner,[0]).firms.find(o=>o.firm===i).next;
 careerAct(s,owner,{type:'career',op:'research',firm:i,...quote},check);
 post(a,'join');
 const [training]=unit(a).trainingPlans;
 post(a,'propose',{raise:2,training});
 assert.equal(unit(owner).dispute.stage,'talk');
 post(owner,'accept');
 const before={cash:f.cash,school:school.cash,personal:n.funds};
 n.activity='在岗';step();advanceCareers(s,()=>{});
 assert.equal(n.career,undefined);
 n.activity='在家休息';step();advanceCareers(s,()=>{});
 assert.equal(n.career.pending.sponsor,i);
 assert.equal(f.cash,before.cash-16);assert.equal(school.cash,before.school+16);
 assert.equal(n.funds,before.personal);
 assert.equal(unit(owner).training.usedAt,s.tick);
 step();advanceCareers(s,()=>{});
 assert.equal(n.career.credentials.automation.sponsor,i);
 assert.equal(f.cash,before.cash-16);assert.equal(school.cash,before.school+16);
 assert.equal(n.funds,before.personal);
 assert.equal(f.pnl.costs,quote.price+16)
});
