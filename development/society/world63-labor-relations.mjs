// Each vote belongs to a current job, never to a planned post, an extra
// payroll or a crowd count. One employee per role. The society transaction
// persists these changes together with the actual work and bank receipts.
import {trainingPlans,sameTraining,needsTraining} from './world63-career-development.mjs';
import {operatingCash} from './world63-credit-market.mjs';
import {industries,jobAt,shiftMs} from '../../site/city2d-jobs.js';

const day=6, raises=[1,2,4], term=7*day, stoppage=3;
const open=f=>f?.open===true&&!f.sealed;
const current=(f,m)=>!!m&&m.round===(f.round??0)&&m.owner===f.owner;
const automatic=f=>!f.owner||f.founder!=null||f.collective||f.registry&&f.owner==='registry:'+f.registry;
const alive=p=>p&&!p.deceased&&p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead';
const pressure=f=>f.reputation<55||f.violations>0;
// A newly productive line or a sustained surplus can motivate workers even
// at a reputable firm. Count only completed, paid work since the last
// agreement. Existing cash, capital subscriptions and loans are not profit.
function gains(f){
 const m=f.labor,baseline=current(f,m)&&m.sharedGains;
 const net=(f.pnl?.netProfit??0)-(baseline?.net??0);
 const wages=(f.pnl?.wages??0)-(baseline?.wages??0);
 return wages>=60&&(f.innovation?.level>(baseline?.level??0)||net>=Math.max(90,Math.ceil(wages/4)))
}
const required=rows=>Math.max(2,Math.floor(rows.length/2)+1);
const bump=m=>m.revision=(m.revision??0)+1;
function union(s,i){
 const cached=s.associations?.[s.firms[i]?.labor?.groupIndex];
 return cached?.workplace===i&&cached.circle===2?cached:s.associations?.find(g=>g.workplace===i&&g.circle===2)
}
const key=(p,role,id)=>JSON.stringify([role,id,p.cid??p.id??null,p.generation??1]);

// The caller has already debited the employer or returned unused escrow.
// This is a bounded flow statistic, never a balance or a second posting.
export function recordLaborCost(s,f,amount,npc,firm){
 if(!Number.isSafeInteger(amount))throw Error('无效的工资变化');
 if(!amount)return;
 if(npc){
  firm??=s.firms.indexOf(f);
  if(amount<0||s.firms[firm]!==f||!s.npcs.slice(firm*5,firm*5+5).includes(npc))throw Error('领薪职工与单位不符');
  npc.laborShift={firm,tick:s.tick,round:f.round??0,cid:npc.cid??npc.id??null,generation:npc.generation??1,amount};
 }
 const m=f.labor??={},today=Math.floor(s.tick/day);
 if(today!==m.day){
  m.yesterday=m.day===today-1?m.cost:0;
  m.day=today;m.cost=0
 }
 m.cost+=amount;
 if(!Number.isSafeInteger(m.cost))throw Error('工资变化超出范围');
 if(npc&&m.certs){
  const g=union(s,firm);
  if(g)reconcile(f,g,rowsOf(s,firm,g))
 }
}
function costs(s,f,training=f.labor?.dispute?.training){
 const m=f.labor,d=Math.floor(s.tick/day);
 const today=m?.day===d?m.cost:0;
 const previous=m?.day===d?m.yesterday:m?.day===d-1?m.cost:0;
 // Keep the higher of one ordinary production cycle or observed payroll,
 // plus input, rent and next debt service. No reservation or debit here.
 const jobs=industries[f.sector].jobs;
 const ordinary=Math.ceil(day*jobs.reduce((n,j)=>n+j.pay,0)/jobs.length);
 const room=operatingCash(s,f)-(training?.price??0)-Math.min(f.credit?.terms?.daily??110,f.debt??0)-(f.owner?12:0)-32-Math.max(ordinary,today,previous);
 const permitted=!training||trainingPlans(s,f).some(q=>sameTraining(q,training));
 return {today,previous,maximum:permitted?(raises.filter(x=>room>=day*x).at(-1)??0):0}
}
function rowsOf(s,i,g){
 const f=s.firms[i],seats=new Map(),rows=[];
 for(const id of f.staff){
  const p=s.people[id];
  if(!p||p.firm!==i||!Number.isInteger(p.role)||!jobAt(f,p.role)||seats.has(p.role))return [];
  seats.set(p.role,id)
 }
 for(let role=0;role<5;role++){
  const id=seats.get(role);
  if(id!=null){
   const p=s.people[id],proof=key(p,role,id);
   if(id!==f.owner&&alive(p)&&!p.suspended){
    const member=!!g&&current(f,f.labor)&&g.members.includes(id)&&f.labor.certs?.[role]===proof;
    rows.push({p,id,role,proof,member})
   }
   continue
  }
  const n=i*5+role,p=s.npcs[n],paid=p?.laborShift;
  if(!alive(p)||!paid||paid.firm!==i||paid.round!==(f.round??0)||paid.cid!==(p.cid??p.id??null)||paid.generation!==(p.generation??1)||
     paid.tick>s.tick||s.tick-paid.tick>=3*day||paid.amount<=0||f.founder===n||f.owner==='npc:'+n)continue;
  const needsRaise=pressure(f)||p.funds<100||gains(f)&&p.xp?.[i]>=3;
  const member=needsRaise||p.trust>=60||p.loyalty<55;
  rows.push({p,role,proof:key(p,role,null),member,needsRaise})
 }
 return rows
}
function charter(s,i){
 const f=s.firms[i],groups=s.associations??=[];
 const id=s.nextAssociation=(s.nextAssociation??0)+1;
 const name=f.name.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'').trim()||'单位'+i;
 const g={id,city:f.city,circle:2,name:name.slice(0,16)+'职工工会',workplace:i,owner:null,
  members:[],cash:0,issues:[],dividends:[],since:s.tick*shiftMs};
 const names=new Set(groups.flatMap(x=>[x.name,x.legalName]));
 for(let n=1;names.has(g.name);n++){
  const suffix='职工工会 · '+n;
  g.name=name.slice(0,20-suffix.length)+suffix
 }
 groups.push(g);
 terms(f,i).groupIndex=groups.length-1;
 return g
}
function reconcile(f,g,rows){
 const m=f.labor;
 const members=rows.filter(x=>x.id&&x.member);
 g.members=members.map(x=>x.id);
 g.npcCount=rows.filter(x=>!x.id&&x.member).length;
 m.certs=Object.fromEntries(members.map(x=>[x.role,x.proof]));
 // A former or replaced employee cannot recover a ballot by rejoining.
 for(const [role,v] of Object.entries(m.dispute?.votes??{})){
  if(!rows.some(x=>x.member&&x.proof===v.proof))delete m.dispute.votes[role]
 }
}
function tally(d,rows,field='yes'){
 const voters=rows.filter(x=>x.member&&d.votes[x.role]?.proof===x.proof);
 const forAction=voters.filter(x=>d.votes[x.role][field]===true);
 return {forAction,yes:forAction.length,pending:voters.filter(x=>d.votes[x.role][field]==null).length}
}
function note(s,f,message,log){
 f.labor.last=message;bump(f.labor);
 log?.(s,f.name+' · '+message);
 return message
}
function finishDispute(s,f){
 if(f.labor.dispute?.stage==='strike'){
  const first=f.labor.firm*5;
  for(const p of s.npcs.slice(first,first+5))if(p.activity==='罢工')p.activity='恢复排班'
 }
 delete f.labor.dispute
}
function close(s,f,message,log){
 finishDispute(s,f);
 f.labor.cooldown=s.tick+day;
 return note(s,f,message,log)
}
function sign(s,f,bonus,log){
 const training=f.labor.dispute.training;
 f.labor.agreement={from:s.tick,until:s.tick+term,bonus,...(training?{training}:{})};
 f.labor.sharedGains={net:f.pnl?.netProfit??0,wages:f.pnl?.wages??0,level:f.innovation?.level??0};
 finishDispute(s,f);
 return note(s,f,'集体合同生效，七天内新班次每班加薪 '+bonus+' 元'+
  (training?'，另含一个'+training.label+'培训名额':''),log)
}
function stop(s,f,log){
 const d=f.labor.dispute;
 d.stage='strike';d.until=s.tick+stoppage;
 return note(s,f,'协商未果，赞成停工的会员罢工三班',log)
}
function counter(s,f,offer,rows,log){
 const d=f.labor.dispute;
 d.stage='counter';d.offer=offer;d.until=s.tick+day;
 for(const row of rows){
  if(!row.id&&d.votes[row.role])d.votes[row.role].accept=offer>=2||row.p.loyalty>=60||!row.needsRaise;
 }
 bump(f.labor);
 return resolve(s,f,rows,log)
}
function resolve(s,f,rows,log){
 const m=f.labor,d=m.dispute,target=required(rows);
 const vote=tally(d,rows);
 if(d.stage==='ballot'){
  if(vote.pending&&s.tick<d.until)return '正在表决加薪与协商失败后的停工授权';
  if(vote.yes<target)return close(s,f,'表决未达在职多数，维持原薪',log);
  d.stage='talk';d.until=s.tick+day;d.opened=s.tick;
  return note(s,f,'加薪议案获通过，等待单位答复',log)
 }
 if(vote.yes<target)return close(s,f,'职工变动，停工授权不再达到多数',log);
 if(d.stage==='strike'){
  if(s.tick>=d.until)return close(s,f,'停工期满，按原薪复工',log);
  return '停工中，可接受原诉求提前复工'
 }
 const maximum=costs(s,f).maximum;
 if(d.stage==='counter'){
  const answer=tally(d,rows,'accept');
  if(answer.pending&&s.tick<d.until)return '正在表决单位的新报价';
  return answer.yes>=target&&maximum>=d.offer?sign(s,f,d.offer,log):stop(s,f,log)
 }
 if(automatic(f)&&s.tick>d.opened){
  const offer=Math.min(maximum,pressure(f)?4:2);
  if(offer>=d.raise)return sign(s,f,d.raise,log);
  if(offer)return counter(s,f,offer,rows,log);
  return stop(s,f,log)
 }
 if(s.tick>=d.until)return stop(s,f,log);
 return '等待单位答复'
}
function propose(s,f,rows,raise,id,log,training){
 const votes={};
 for(const x of rows)if(x.member){
  const yes=x.id?(x.id===id?true:null):raise<=2||x.needsRaise;
  votes[x.role]={proof:x.proof,yes};
 }
 f.labor.dispute={stage:'ballot',raise,until:s.tick+day,votes,...(training?{training}:{})};
 bump(f.labor);
 return resolve(s,f,rows,log)
}
function terms(f,i){
 const m=f.labor??={};
 if(!current(f,m)){
  const {revision=0,day,cost,yesterday}=m;
  f.labor={firm:i,owner:f.owner,round:f.round??0,revision,day,cost,yesterday}
 }
 return f.labor
}

export function laborAct(s,id,a,check,log){
 const {op,firm:i,raise}=a,f=s.firms[i];
 check(typeof id==='string'&&id&&Object.hasOwn(s.people,id)&&a.type==='labor'&&Number.isSafeInteger(i)&&i>=0&&open(f),'请核对营业中的用人单位');
 check(Object.keys(a).every(k=>['type','op','firm','request','scope','round','revision'].includes(k)||
  k==='raise'&&['propose','counter'].includes(op)||k==='yes'&&op==='vote'||k==='training'&&op==='propose'),'劳资操作参数无效');
 check(a.round===(f.round??0)&&a.revision===(f.labor?.revision??0),'劳资事项已变化，请刷新');
 const m=f.labor,g=union(s,i),rows=rowsOf(s,i,g),me=rows.find(x=>x.id&&x.id===id);
 const d=current(f,m)?m.dispute:null;
 let message;
 if(op==='join'){
  check(me&&!me.member,'仅本单位在职员工可申请入会，且不能重复加入');
  const group=g??charter(s,i);
  terms(f,i);
  me.member=true;
  reconcile(f,group,rows);
  message=note(s,f,'已加入'+group.name);
 }else if(op==='leave'){
  check(me?.member,'当前没有本单位工会会员资格');
  leaveLabor(s,f,me.p);
  message='已退出本单位工会';
 }else if(op==='propose'){
  check(me?.member&&!d&&!(m.agreement?.until>s.tick)&&!(m.cooldown>s.tick),'需有会员资格，且不在合同、争议或冷静期内');
  check(raises.includes(raise)&&rows.filter(x=>x.member).length>=required(rows),'需有足额会员，并选择有效的加薪幅度');
  const training=Object.hasOwn(a,'training')?trainingPlans(s,f).find(q=>sameTraining(q,a.training)):null;
  check(!Object.hasOwn(a,'training')||training,'转岗培训岗位、费用或机构已变化');
  message=propose(s,f,rows,raise,id,log,training);
 }else{
  check(d&&d.until>s.tick&&g,'没有待处理的协商');
  if(op==='vote'){
   const v=d.votes[me?.role],field=d.stage==='ballot'?'yes':'accept';
   check(['ballot','counter'].includes(d.stage)&&me?.member&&v?.proof===me.proof&&v[field]==null&&typeof a.yes==='boolean','不在表决名单或已投票');
   v[field]=a.yes;bump(m);
   message=resolve(s,f,rows,log);
  }else{
   check(f.owner===id&&!automatic(f)&&tally(d,rows).yes>=required(rows),'请核对经营权和有效表决人数');
   const maximum=costs(s,f).maximum;
   if(op==='accept'){
    check(['talk','strike'].includes(d.stage)&&maximum>=d.raise,'工资和运营预算不足，或尚未进入协商');
    message=sign(s,f,d.raise,log);
   }else if(op==='counter'){
    check(d.stage==='talk'&&raises.includes(raise)&&raise<d.raise&&raise<=maximum,'请在预算内提供低于诉求的新报价');
    message=counter(s,f,raise,rows,log);
   }else{
    check(op==='reject'&&d.stage==='talk','当前不能拒绝或操作无效');
    message=stop(s,f,log)
   }
  }
 }
 return [0,message]
}

// Called before the old role link is cleared. Closed or stale work links are
// also swept each shift. A collective agreement stays with the employer.
export function leaveLabor(s,f,person){
 const m=f?.labor;
 if(!m||!current(f,m))return;
 const i=m.firm,g=union(s,i);
 if(!g||s.firms[i]!==f)return;
 const rows=rowsOf(s,i,g);
 const departing=rows.find(x=>x.p===person);
 // A suspended employee is already excluded by rowsOf. Losing the role
 // must still revoke the old membership before a possible same-day rehire.
 if(departing)departing.member=false;
 else if(!g.members.some(id=>s.people[id]===person))return;
 reconcile(f,g,rows);bump(m);
 if(m.dispute)resolve(s,f,rows)
}

export function advanceLabor(s,log){
 const groups=new Map((s.associations??[]).filter(g=>g.circle===2&&g.workplace!=null).map(g=>[g.workplace,g]));
 for(const [i,f] of s.firms.entries()){
  let g=groups.get(i);
  if(!g&&(!open(f)||s.tick%day||!pressure(f)&&!gains(f)&&
     !s.npcs.slice(i*5,i*5+5).some(p=>p.funds<100)))continue;
  const rows=f.open?rowsOf(s,i,g):[];
  const willing=rows.filter(x=>!x.id&&x.member&&x.needsRaise);
  if(!g){
   if(willing.length<required(rows))continue;
   g=charter(s,i);
  }
  const m=terms(f,i);
  reconcile(f,g,rows);
  if(m.agreement?.until<=s.tick){delete m.agreement;note(s,f,'集体合同到期，新班次恢复岗位报价',log)}
  if(m.dispute){
   if(!open(f))close(s,f,'单位暂停营业，协商中止',log);
   else resolve(s,f,rows,log);
   if(m.dispute?.stage==='strike'){
    for(const x of tally(m.dispute,rows).forAction)if(!x.id)x.p.activity='罢工'
   }
  }else if(open(f)&&!m.agreement&&!(m.cooldown>s.tick)&&s.tick%day===0&&willing.length>=required(rows)){
   const training=trainingPlans(s,f).find(q=>rows.some(x=>x.role===q.role&&!x.id&&needsTraining(x.p,q)));
   propose(s,f,rows,pressure(f)?4:2,null,log,training);
  }
 }
}
export function laborPay(s,f,role,basePay){
 const m=f?.labor,a=m?.agreement;
 return a&&current(f,m)&&Number.isInteger(role)&&jobAt(f,role)&&a.from<=s.tick&&a.until>s.tick?basePay+a.bonus:basePay
}
function strikers(s,f){
 const m=f?.labor,d=m?.dispute;
 if(d?.stage!=='strike'||d.until<=s.tick||!open(f)||!current(f,m)||s.firms[m.firm]!==f)return [];
 const g=union(s,m.firm);
 if(!g)return [];
 const rows=rowsOf(s,m.firm,g),vote=tally(d,rows);
 return vote.yes>=required(rows)?vote.forAction:[]
}
export function onStrike(s,f,role,person){
 return strikers(s,f).some(x=>x.role===role&&x.p===person)
}
export function roleOnStrike(s,f,role){
 return strikers(s,f).some(x=>x.role===role)
}

export function laborView(s,id,focus){
 const units=[];
 let meStrike=false;
 for(const [firm,f] of s.firms.entries()){
  const employee=s.people[id]?.firm===firm,owner=!!id&&f.owner===id;
  const m=f.labor;
  if(!employee&&!owner&&(!m?.certs||!(focus??[0]).includes(f.city)))continue;
  const g=union(s,firm),rows=rowsOf(s,firm,g),me=rows.find(x=>x.id&&x.id===id);
  const eligible=!!me,member=!!me?.member;
  const bonus=laborPay(s,f,0,0),striking=strikers(s,f);
  if(striking.some(x=>x.id&&x.id===id))meStrike=true;
  const unit={firm,owner,eligible,member,bonus,striking:striking.length,union:g?.name,
   until:bonus?m.agreement.until:null};
  if(owner||eligible){
   const active=current(f,m),d=active?m.dispute:null;
   const total=g?rows.filter(x=>x.member).length:0,target=required(rows);
   const cooldown=active?Math.max(0,(m.cooldown??0)-s.tick):0;
   Object.assign(unit,{revision:m?.revision??0,round:f.round??0,total,target,workers:rows.length,
    last:active?m.last:null,cooldown,canPropose:member&&!d&&!bonus&&!cooldown&&total>=target,
    costs:owner?costs(s,f):null});
   if(unit.canPropose)unit.trainingPlans=trainingPlans(s,f);
   if(bonus&&m.agreement.training)unit.training={...m.agreement.training};
   if(d){
    const field=d.stage==='counter'?'accept':'yes',v=d.votes[me?.role];
    unit.dispute={stage:d.stage,raise:d.raise,offer:d.offer,until:d.until,
     ...(d.training?{training:{...d.training}}:{}),
     canVote:member&&['ballot','counter'].includes(d.stage)&&v?.proof===me.proof&&v[field]==null};
    if(member&&['ballot','counter'].includes(d.stage)){
     const {yes,pending}=tally(d,rows,field);
     Object.assign(unit.dispute,{yes,pending})
    }
   }
  }
  units.push(unit)
 }
 return {units,meStrike}
}
