// Career decisions run inside the existing society CAS. The worker posts the
// returned personal delta. NPCs and firms instead pay out of their own cash.
import {jobAt,shiftMs,towns} from '../../site/city2d-jobs.js';
import {schools,stages} from '../../site/city2d-schools.js';
import {inCustody} from '../../site/city2d-law.js';
import {recordOperations} from './world63-firm-books.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const open=f=>f?.open===true&&!f.sealed;
const courses={
 driving:{label:'驾驶执照',sector:8,price:18,use:'应聘公交、货车司机，承接车队营运订单。',lessons:[
  ['红灯亮起，车辆应当怎么做？','停在停止线前','加速驶过','停在人行横道上'],
  ['斑马线上有人过街，应当怎么做？','让行人先通过','贴近行人抢行','鸣笛催促行人']
 ]},
 english:{label:'商贸英语',sector:5,price:12,use:'应聘导游、跨境采购等岗位，参与双语交流。',lessons:[
  ['访客说 “Where is the station?”，他想去哪里？','车站','旅馆','医院'],
  ['订单注明 “Deliver before Friday”，应在何时交货？','星期五之前','星期五之后','下个月']
 ]},
 automation:{label:'自动化职业资格',sector:5,price:16,use:'转入数控、智能仓储和其他自动化岗位。',lessons:[
  ['调整产线后，如何确认首批货物达到要求？','按标准抽检','直接入库','照抄上批记录'],
  ['多次测量结果偏离标准值，应先做什么？','核对量具校准记录','修改标准值','删去偏差记录']
 ]}
};

// Only a real course and its current question can benefit from a joint
// practice. This map carries no residents, questions, grades or balances.
const studyGroups={guild:'automation',culture:'english',volunteer:'driving'};
const tips={
 driving:['先看路口的停止标线，红灯也约束转弯前的通行。','斑马线是行人过街的空间，要留足安全距离。'],
 english:['先找出问句里表示目的地的名词，station 是交通设施。','注意 before 表示一个时间上限。'],
 automation:['首批产品要用可复查的质量证据来验收。','读数持续偏向同一方向时，要排查测量工具的系统误差。']
};
export function peerLesson(person,kind){
 if(!Object.hasOwn(studyGroups,kind))return;
 const course=studyGroups[kind],pending=record(person)?.pending;
 return {course,label:courses[course].label,qualified:earned(person,course),
  ticket:pending?.course===course?pending.ticket:undefined}
}
function practiceHint(s,p,q){
 const r=p.communityPractice;
 if(!r||r.lessonTicket!==q.ticket||!natural(q.ticket)||r.generation!==generation(p))return;
 const now=Math.max(s.now??0,s.tick*shiftMs);
 if(!natural(r.at)||r.at<r.openedAt||now<r.at||now>=r.openedAt+6*shiftMs)return;
 const g=s.associations?.find(g=>g.id===r.group),session=g?.program;
 if(session?.openedAt!==r.openedAt||session?.coach!==q.course||
    studyGroups[session.kind]!==q.course||g.workplace!=null)return;
 return tips[q.course][q.passed]
}

// Preserve the employer, supply chain, base role indices and positions.
// Each phase converts one role on turnover or after incumbent retraining.
const paths={
 6:{industry:'智慧零售',steps:[
  [1,'自助结算','自助结算维护员','校验自助终端账目','automation'],
  [2,'跨境选品','跨境采购专员','核对外文采购单','english']
 ]},
 7:{industry:'智能制造',steps:[
  [0,'数控加工','数控操作员','核对数控加工参数','automation'],
  [1,'柔性产线','机器人集成师','复核柔性产线工序','automation']
 ]},
 8:{industry:'智慧物流',steps:[
  [2,'自动分拣','智能仓储员','复核分拣异常','automation'],
  [3,'多式联运','国际联运调度员','核对国际联运班表','english']
 ]},
 10:{industry:'精准农业',steps:[
  [1,'传感灌溉','灌溉技师','校验土壤传感器','automation'],
  [2,'设施栽培','温室工程师','核对温室环境记录','automation']
 ]}
};
const levelOf=f=>paths[f?.sector]&&[1,2].includes(f.innovation?.level)?f.innovation.level:0;
export const productionBonus=f=>open(f)?levelOf(f):0;
const generation=p=>p?.generation??1;
const record=p=>p?.career?.generation===generation(p)?p.career:null;
function earned(p,key){
 const cert=record(p)?.credentials?.[key];
 return cert?.course===key&&natural(cert.provider)&&cert.provider%12===courses[key].sector&&
  natural(cert.paid)&&cert.paid>0&&natural(cert.paidAt)&&natural(cert.issuedAt)&&cert.issuedAt>=cert.paidAt&&
  cert.passed===courses[key].lessons.length&&natural(cert.attempts)&&cert.attempts>=cert.passed;
}
export const hasDrivingLicense=p=>earned(p,'driving');
export const hasLanguageCertificate=p=>earned(p,'english');
const diplomas=p=>Array.isArray(p?.students?.self?.diplomas)?p.students.self.diplomas:[];
const education=p=>diplomas(p).reduce((stage,d)=>Math.max(stage,schools[d.school]?.stage??-1),-1);
const specialist=(p,sector)=>diplomas(p).some(d=>schools[d.school]?.stage>=2&&d.major===sector&&d.practice===true);
function experience(s,p,sector){
 let completed=0;
 for(const [index,count] of Object.entries(p?.xp??{})){
  const firm=s.firms[index];
  if(firm&&(sector==null||firm.sector===sector)&&natural(count))completed+=count;
 }
 return completed;
}
const licenseFor=job=>['公交司机','货车司机'].includes(job.title)?'driving':job.title==='导游'?'english':null;
// Useful qualifications can raise wages even when a licence is not a
// condition of employment. A converted post uses only its new requirements.
const electives={快递员:'driving',调度员:'driving',编辑:'english',酒店经理:'english',
 质检员:'automation',维修员:'automation',工程师:'automation'};
const electiveSectors=[7,8,11];
const conversion=(f,role)=>paths[f.sector]?.steps.find(([slot],i)=>slot===role&&i<levelOf(f));

function skillPremium(base,step){
 const required=step?.[4]??licenseFor(base);
 const course=required??electives[base.title];
 return {course,value:required?2:course?1:0}
}
const seniorStep=(f,step)=>!!step&&step===paths[f.sector].steps[1];
const techPremium=(f,step)=>step?(seniorStep(f,step)?4:2):0;

// A quote, never proof of a vacancy or a payment. Existing exams, appointment
// rules and the worker's locked shift wage still apply independently.
export function careerJob(s,f,role,person,index=s.firms.indexOf(f)){
 const base=natural(role)&&jobAt(f,role);
 if(!base)return;
 const step=conversion(f,role),required=step?.[4]??licenseFor(base);
 const shifts=experience(s,person,f.sector),stage=education(person);
 const senior=seniorStep(f,step);
 const missing=[];
 if(required&&!earned(person,required))missing.push(courses[required].label);
 if(senior&&stage<2&&shifts<3)missing.push('高中毕业或同行业完成 3 班');
 const incumbent=person&&index>=0&&(
  s.npcs[index*5+role]===person||
  person.firm===index&&person.role===role&&f.staff.some(id=>s.people[id]===person));
 const retain=incumbent&&missing.length>0;
 const job=step&&!retain?{...base,title:step[2],duty:step[3]}:base;
 const educationPay=Number(stage>=2)+Number(specialist(person,f.sector));
 const skill=skillPremium(base,retain?null:step);
 const certificatePay=Number(person?.certificates?.[index+'-'+role]===true)+
  (skill.course&&earned(person,skill.course)?skill.value:0);
 const experiencePay=Math.min(2,Math.floor(shifts/3));
 const technologyPay=retain?0:techPremium(f,step);
 return {...job,pay:job.pay+educationPay+certificatePay+experiencePay+technologyPay,
  blocked:missing.length&&!retain?'还需'+missing.join('、'):null,
  ...(step?{transition:retain?'保留原职，转为'+step[2]+'还需'+missing.join('、'):'原岗位为'+base.title}:{}),
  educationPay,certificatePay,experiencePay,technologyPay};
}

// Explain the next relevant choice using the existing appointment. Hold
// general experience, diplomas and collective pay fixed for this comparison.
// No forecast is posted as a wage, certificate, vacancy or credit evidence.
function jobProgress(s,id,p){
 if(!p||!natural(p.firm)||!natural(p.role)||p.suspended)return;
 const f=s.firms[p.firm];
 if(!open(f)||!f.staff.includes(id))return;
 const base=jobAt(f,p.role);
 if(!base)return;
 const project=f.innovation?.project,planned=project&&paths[f.sector]?.steps[project.level-1];
 const waiting=!!planned&&planned[0]===p.role;
 const step=waiting?planned:conversion(f,p.role);
 const {course,value}=skillPremium(base,step);
 if(!course)return;
 const held=earned(p,course);
 const shifts=seniorStep(f,step)&&education(p)<2?Math.max(0,3-experience(s,p,f.sector)):0;
 if(held&&!waiting&&!shifts)return;
 const now=skillPremium(base,null);
 const prior=now.course&&earned(p,now.course)?now.value:0;
 const extra=techPremium(f,step)+value-prior;
 return {firm:p.firm,role:p.role,title:step?.[2]??base.title,course,label:courses[course].label,
  waiting,shifts,held,extra,breakEven:!held&&extra>0?Math.ceil(courses[course].price/extra):null}
}

// Stage the firm's existing P&L without installing the separate storefront
// governance fields on a society firm. No new period per simulation tick.
function posting(f,delta){
 if(!open(f)||!natural(f.cash)||!natural(f.cash+delta))return null;
 const q={cash:f.cash,pnl:f.pnl&&{...f.pnl}};
 recordOperations(q,delta>0?{revenue:delta}:{costs:-delta});
 const {pnl}=q;
 if(![pnl,pnl.current].every(b=>natural(b.revenue)&&natural(b.wages)&&
   natural(b.costs)&&natural(b.wages+b.costs)&&Number.isSafeInteger(b.netProfit)))return null;
 return {cash:f.cash+delta,pnl};
}
function provider(s,city,sector){
 if(!natural(city)||!towns[city])return null;
 const index=city*12+sector,f=s.firms[index];
 return open(f)&&f.city===city&&f.sector===sector?index:null;
}
// Only a paid R&D project or an already converted role creates a bargaining
// option. It belongs to the job slot, never to a name supplied by the client.
export function trainingPlans(s,f){
 const path=paths[f.sector];
 if(!path||!open(f)||!f.innovation)return [];
 const completed=levelOf(f);
 const stages=completed+Number(f.innovation.project?.level===completed+1);
 return path.steps.slice(0,stages).flatMap(([role,,title,,course],i)=>{
  const spec=courses[course],school=provider(s,f.city,spec.sector);
  if(school==null)return [];
  return [{level:i+1,role,title,course,label:spec.label,price:spec.price,
   provider:school,providerRound:s.firms[school].round??0}]
 })
}
export function sameTraining(terms,quote){
 return !!quote&&typeof quote==='object'&&!Array.isArray(quote)&&
  Object.keys(terms).length===Object.keys(quote).length&&
  Object.entries(terms).every(([k,v])=>v===quote[k])
}
export function needsTraining(person,plan){
 return !earned(person,plan.course)&&!record(person)?.pending
}
function provision(s,f){
 const m=f?.labor,a=m?.agreement;
 if(!a?.training||a.training.usedAt!=null||a.from>s.tick||a.until<=s.tick||
    m.owner!==f.owner||m.round!==(f.round??0)||s.firms[m.firm]!==f)return;
 return a.training
}
// A funded seat is a term of employment, not a voucher the worker can move
// or redeem for money. Actual enrollment also requires current attendance
// evidence for a standby worker, with no named employee in the same seat.
function trainingOffer(s,f,index,role,p,id){
 if(!f||!open(f)||!p)return;
 const plan=provision(s,f);
 if(!plan||plan.role!==role||!needsTraining(p,plan))return;
 if(id!=null){
  if(f.owner===id||p.firm!==index||p.role!==role||!f.staff.includes(id)||s.people[id]!==p)return
 }else{
  const pos=5*index+role,paid=p.laborShift;
  if(s.npcs[pos]!==p||f.founder===pos||f.staff.some(k=>s.people[k]?.role===role)||
     !paid||!natural(paid.amount)||!paid.amount||paid.firm!==index||paid.round!==(f.round??0)||
     !natural(paid.tick)||paid.tick>s.tick||s.tick-paid.tick>=18||
     paid.cid!==(p.cid??p.id??null)||paid.generation!==generation(p))return
 }
 const agreement=f.labor.agreement;
 const valid=trainingPlans(s,f).some(q=>sameTraining(q,plan));
 const blocked=!valid?'原培训机构或岗位已发生变化':f.cash<researchReserve(f)+plan.price?'企业需补足周转金后才能支付':null;
 return {firm:index,round:f.round??0,from:agreement.from,until:agreement.until,plan:{...plan},blocked}
}
function useTraining(s,p,offer){
 if(!offer||offer.blocked)return false;
 const {plan,firm}=offer,f=s.firms[firm],debit=posting(f,-plan.price);
 if(!debit||!enroll(s,p,plan.course,f.city,false))return false;
 Object.assign(f,debit);
 f.labor.agreement.training.usedAt=s.tick;
 f.labor.revision++;
 p.career.pending.sponsor=firm;
 return true
}
function enroll(s,p,course,city,npc){
 const spec=courses[course],index=provider(s,city,spec.sector);
 if(index==null||record(p)?.pending||earned(p,course))return false;
 const destination=s.firms[index],payment=posting(destination,spec.price);
 const ticket=(s.nextPaper??0)+1;
 if(!payment||!natural(ticket)||npc&&(!natural(p.funds)||p.funds<spec.price+65))return false;
 Object.assign(destination,payment);
 if(npc)p.funds-=spec.price;
 s.nextPaper=ticket;
 p.career=record(p)??{generation:generation(p),credentials:{}};
 p.career.pending={course,ticket,provider:index,paid:spec.price,paidAt:s.tick,passed:0,attempts:0};
 return true;
}
const correctIndex=q=>(Math.imul(q.ticket,2654435761)>>>16)%3;
function paper(s,p,q){
 if(!q)return null;
 const spec=courses[q.course],row=spec.lessons[q.passed],hint=practiceHint(s,p,q);
 return {ticket:q.ticket,course:q.course,label:spec.label,title:row[0],...(hint?{hint}:{}),
  choices:[0,1,2].map(i=>row[1+(i-correctIndex(q)+3)%3]),
  passed:q.passed,total:spec.lessons.length,attempts:q.attempts,...(q.sponsor!=null?{sponsor:q.sponsor}:{})};
}
function grade(s,p,answer){
 const q=p.career.pending,course=courses[q.course];
 const coached=!!practiceHint(s,p,q);
 p.energy-=coached?1:2;
 if(coached)q.assisted=(q.assisted??0)+1;
 q.attempts++;
 const correct=answer===correctIndex(q);
 if(correct)q.passed++;
 if(q.passed===course.lessons.length){
  p.career.credentials[q.course]={...q,issuedAt:s.tick};
  delete p.career.pending;
  return '通过考核 · 获得'+course.label;
 }
 q.ticket=++s.nextPaper;
 return correct?'回答正确，继续下一题':'答案不正确，请重试，无需再次缴费';
}

// A fully upgraded local firm can sell know-how to a peer. The peer can
// actually choose this cheaper source only once the branch exists in-world.
function localTechnology(s){
 const byMarket=new Map();
 for(const [index,f] of s.firms.entries()){
  if(levelOf(f)!==2||!open(f)||!(f.innovation.completedAt<s.tick))continue;
  const key=f.city*12+f.sector,leaders=byMarket.get(key);
  // At most two distinct operators are needed to exclude related firms.
  if(!leaders)byMarket.set(key,[index]);
  else if(leaders.length===1&&s.firms[leaders[0]].owner!==f.owner)leaders.push(index);
 }
 return byMarket;
}
function researchQuote(s,f,market){
 const path=paths[f?.sector],level=levelOf(f)+1;
 if(!open(f)||!path||level>2||f.innovation?.project)return null;
 const peer=market.get(f.city*12+f.sector)?.find(i=>s.firms[i].owner!==f.owner);
 const index=peer??provider(s,f.city,5);
 if(index==null)return null;
 const [role,name,title,,key]=path.steps[level-1];
 return {level,round:f.round??0,provider:index,providerRound:s.firms[index].round??0,price:(peer==null?90:75)*level,effort:4*level,
  name,oldTitle:jobAt(f,role).title,title,skill:courses[key].label};
}
const researchReserve=f=>80+(f.debt?Math.min(f.debt,f.credit?.terms?.daily??110):0);
function startResearch(s,f,quote){
 const dest=s.firms[quote.provider];
 const debit=posting(f,-quote.price),credit=posting(dest,quote.price);
 // Keep one input purchase, payroll headroom and the next debt installment.
 if(!debit||!credit||debit.cash<researchReserve(f)+(provision(s,f)?.price??0))return false;
 Object.assign(f,debit);Object.assign(dest,credit);
 const record=f.innovation??={level:0,receipts:[]};
 record.project={...quote,paidAt:s.tick,through:s.tick,progress:0};
 return true;
}
export function careerAct(s,id,a,check){
 const p=s.people[id];
 check(p&&natural(s.tick)&&!p.suspended&&!p.incident&&!inCustody(p.armory?.case),'角色或世界时钟不可用');
 if(a.op==='research'){
  const firm=natural(a.firm)&&s.firms[a.firm];
  check(firm&&firm.owner===id&&open(firm),'只有正在营业的企业经营者能安排研发');
  const q=researchQuote(s,firm,localTechnology(s));
  check(q&&q.level===a.level&&q.provider===a.provider&&q.price===a.price&&q.round===a.round&&
   q.providerRound===a.providerRound,'企业、研发阶段或报价有变，请刷新');
  check(startResearch(s,firm,q),'请核对研发双方账目，并留足周转金与下一期还款');
  return [0,firm.name+'投入 '+q.price+' 联邦币研发'+q.name];
 }
 check(!p.work&&!p.assignment&&!p.tram&&!p.ride,'先完成当班工作或营运行程');
 const q=record(p)?.pending;
 const cost=a.op==='answer'&&q&&practiceHint(s,p,q)?1:2;
 check(p.energy>=cost,'需要至少 '+cost+' 点体力才能学习');
 if(a.op==='sponsored'){
  const offer=trainingOffer(s,s.firms[p.firm],p.firm,p.role,p,id);
  check(offer&&a.firm===offer.firm&&a.round===offer.round&&a.from===offer.from&&
   sameTraining(offer.plan,a.plan),'集体培训条款、岗位或名额已变化');
  check(!offer.blocked,offer.blocked);
  check(useTraining(s,p,offer),'请核对学校与企业账目');
  return [0,'已报名'+offer.plan.label+'，由单位支付 '+offer.plan.price+' 元，无需个人缴费']
 }
 if(a.op==='enroll'){
  check(typeof a.course==='string'&&Object.hasOwn(courses,a.course),'请选择已开设的课程');
  const course=courses[a.course];
  check(a.price===course.price&&enroll(s,p,a.course,a.city,false),'请核对学费、开课机构和进修记录');
  return [-course.price,'已报名'+course.label+' · 学费 '+course.price+' 联邦币'];
 }
 check(a.op==='answer'&&q&&q.ticket===a.ticket&&natural(a.answer)&&a.answer<3&&
  natural(s.nextPaper+1),'题目已更新，请重新查看');
 return [0,grade(s,p,a.answer)];
}

function electiveFor(s,f,index,role,n){
 const key=electives[jobAt(f,role)?.title],paid=n.laborShift;
 // Career prospects alone cannot spend a resident's last savings. Look for
 // regular paid work in this same role, and two subsistence reserves.
 if(!key)return;
 // Electives add one yuan per paid shift. A worker with lower attachment
 // first looks for a track record long enough to cover the tuition.
 const price=courses[key].price;
 const tenure=n.loyalty>=70?3:n.loyalty>=55?Math.ceil(price/2):price;
 if(n.funds<130+price||!(n.xp?.[index]>=tenure)||
    !paid||paid.firm!==index||paid.round!==(f.round??0)||paid.cid!==(n.cid??n.id??null)||
    paid.generation!==generation(n)||!(paid.amount>0)||!natural(paid.tick)||
    paid.tick>s.tick||s.tick-paid.tick>=18)return;
 return key
}
function planStudy(s,f,index,role,onStrike,studying){
 const n=s.npcs[index*5+role];
 const at=s.tick*shiftMs;
 if(!n||n.activity!=='在家休息'||!(n.energy>=30)||n.career?.studiedAt>=s.tick||
  n.communityPractice?.at>=at||n.laborShift?.tick===s.tick||n.deceased||n.lifeStatus==='deceased'||
  n.incident||n.suspended||(n.health??100)<60||n.work||n.assignment||n.railJourney||
  n.outing?.until>at||n.leisure?.active?.until>at||n.tram||n.coverUntil>=s.tick||n.knockedOutUntil>s.tick*shiftMs||inCustody(n.armory?.case)||
  onStrike(s,f,role,n)||!(n.xp?.[index]>0))return;
 const grant=trainingOffer(s,f,index,role,n);
 const key=record(n)?.pending?.course??grant?.plan.course??conversion(f,role)?.[4]??
  licenseFor(jobAt(f,role))??electiveFor(s,f,index,role,n);
 if(!key||earned(n,key))return;
 if(!record(n)?.pending&&!(grant?useTraining(s,n,grant):enroll(s,n,key,f.city,true)))return;
 studying.set(n,index)
}
function finishStudy(s,n,index){
 if(!natural(s.nextPaper+1))return;
 const q=n.career.pending,coached=!!practiceHint(s,n,q);
 const group=n.communityPractice?.at===s.tick*shiftMs;
 if(group&&!coached)return;
 // Same questions and tuition. Practice improves the chance of passing;
 // seeded skill alone never produces a certificate or work experience.
 const prepared=n.skill+Math.min(3,n.xp[index])+q.attempts*2+(coached?2:0)>=7+q.passed*2;
 const answer=(correctIndex(q)+(prepared?0:1))%3;
 // A coached attempt is the exercise within this session. The resident
 // has no second, independent study slot or additional work this shift.
 if(group)n.communityPractice.reviewed=true;
 else n.career.studiedAt=s.tick;
 n.memory=(group?'社群带练 · ':'')+courses[q.course].label+' · '+grade(s,n,answer);
}
function progressResearch(s,f,index,onStrike,log){
 const r=f.innovation,q=r.project;
 if(q.through>=s.tick)return;
 q.through=s.tick;
 const [slot,,,,skill]=paths[f.sector].steps[q.level-1],operator=s.npcs[index*5+slot];
 const employees=f.staff.map(id=>s.people[id]).filter(p=>p?.firm===index&&!p.suspended);
 if(!operator||onStrike(s,f,slot,operator)||
   employees.some(p=>p.role===slot&&onStrike(s,f,slot,p)))return;
 const trained=p=>specialist(p,f.sector)||earned(p,skill);
 const mentor=employees.some(p=>trained(p)&&!onStrike(s,f,p.role,p));
 q.progress=Math.min(q.effort,q.progress+(mentor||trained(operator)?2:1));
 if(q.progress<q.effort)return;
 r.level=q.level;r.completedAt=s.tick;
 r.receipts.push({...q,completedAt:s.tick});
 delete r.project;
 log(s,f.name+'完成'+q.name+'研发，新增'+q.title+'转岗机会');
}

export function advanceCareers(s,log,onStrike=()=>false,arrangePractice){
 const studying=new Map();
 let market;
 for(const [index,f] of s.firms.entries()){
  if(!open(f))continue;
  if(f.innovation?.project)progressResearch(s,f,index,onStrike,log);
  else if(paths[f.sector]&&levelOf(f)<2&&(index+s.tick)%6===0&&
    (f.founder!=null&&s.npcs[f.founder]&&f.owner==='npc:'+f.founder||
     f.collective&&f.owner==='coop:'+index)&&!f.debt&&f.cash>=350&&
    (f.orders>=2||f.contracts>=2)&&f.stock<=3*f.branches&&f.innovation?.completedAt!==s.tick){
   const q=researchQuote(s,f,market??=localTechnology(s));
   if(q)startResearch(s,f,q);
  }
  if(levelOf(f)||f.innovation?.project||electiveSectors.includes(f.sector)){
   for(let role=0;role<5;role++)planStudy(s,f,index,role,onStrike,studying);
  }
 }
 // No persistent queue. Resolve this shift against actual local coaches
 // and seats before committing to a solo exam.
 arrangePractice?.(studying);
 for(const [n,index] of studying)finishStudy(s,n,index)
}

export function careerView(s,id,focus){
 const person=s.people[id],student=record(person);
 const selected=new Set((focus??[0]).slice(0,2));
 const firms=[];
 let market;
 for(const [index,f] of s.firms.entries()){
  const path=paths[f.sector],r=f.innovation,mine=!!person&&f.owner===id;
  if(!path||!selected.has(f.city)||!mine&&!levelOf(f))continue;
  const level=levelOf(f),round=f.round??0;
  const row={firm:index,level,industry:path.industry,roles:path.steps.slice(0,level).map(step=>step[2])};
  if(mine){
   const q=r?.project;
   const quote=researchQuote(s,f,market??=localTechnology(s));
   row.next=quote&&{...quote,reserve:researchReserve(f)+(provision(s,f)?.price??0)};
   if(q)row.project={name:q.name,title:q.title,progress:q.progress,effort:q.effort};
   row.payments=[...(r?.receipts??[]),...(q?[q]:[])].filter(p=>p.round===round)
    .map(({provider,price,name,paidAt})=>({provider,price,name,paidAt}));
  }
  firms.push(row);
 }
 return {
  driving:hasDrivingLicense(person),language:hasLanguageCertificate(person),
  education:stages[education(person)]??'暂无毕业记录',experience:experience(s,person),
  question:paper(s,person,student?.pending),progress:jobProgress(s,id,person),
  training:person&&trainingOffer(s,s.firms[person.firm],person.firm,person.role,person,id),
  courses:Object.entries(courses).map(([key,{label,sector,price,use}])=>{
   const held=earned(person,key),course={key,label,sector,price,use,earned:held,
    optional:Object.keys(electives).filter(title=>electives[title]===key)};
   if(held){
    const {provider,paid,attempts,sponsor,assisted}=student.credentials[key];
    course.certificate={provider,paid,attempts,...(assisted?{assisted}:{}),...(sponsor!=null?{sponsor}:{})};
   }
   return course;
  }),firms
 };
}
