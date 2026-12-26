// Formal city hall case intake. Use only the actual saved actor, employer,
// authorized current-world scope (checked by the owner), and fresh presence.
// No generated actor, private pilot, cash, property or identity mutation.
import {address,towns,shiftMs,jobAt} from '../../site/city2d-jobs.js';
import {wards} from '../../site/city2d-atlas.js';
import {housingAccess} from './home-market.mjs';
const cityValid=n=>Number.isSafeInteger(n)&&n>=0&&n<towns.length;
const own=(s,id)=>Object.hasOwn(s.people??{},id)?s.people[id]:null;
const generation=p=>p?.generation==null?1:Number.isSafeInteger(p.generation)&&p.generation>0?p.generation:null;
const citizen=p=>!!p&&generation(p)!==null&&typeof p.cid==='string'&&p.cid.trim()===p.cid&&p.cid.length>0&&p.cid.length<=128&&!p.deceased&&p.lifeStatus!=='deceased'&&!p.incident;
const kinds=new Set(['residence-register','residence-correction','identity-copy']);
const ops=new Set(['municipal-submit','municipal-review','municipal-withdraw']);
export const municipalAction=a=>a?.type==='works'&&ops.has(a.op);
const near=(spot,city,[x,y],radius=70)=>spot?.room===address(city,0).id+':1'&&Number.isFinite(spot.x)&&Number.isFinite(spot.y)&&Math.hypot(spot.x-x,spot.y-y)<=radius;
const desk={1:[107,244],2:[704,244]};
const site=(s,city)=>s.firms?.[city*12];
const isCivic=(f,city)=>f?.city===city&&f.sector===0&&f.open&&!f.sealed&&!f.publicOffice;
function clerk(s,id,city){
 const p=own(s,id),f=site(s,city);
 if(!citizen(p)||!isCivic(f,city)||p.firm!==city*12||!desk[p.role]||!jobAt(f,p.role)||p.suspended||!f.staff?.includes(id))return null;
 const w=p.work;
 return w&&!w.done&&w.offSite===false&&Number.isSafeInteger(w.last)&&s.now>=w.last&&s.now-w.last<=12000*50&&Number.isFinite(w.elapsed)&&w.elapsed>=0&&w.elapsed<shiftMs?p:null;
}
function evidence(s,p,kind,city){
 if(!citizen(p))return 'identity-unavailable';
 if(kind==='identity-copy')return 'verified-character';
 const home=housingAccess(p);
 if(home?.city===city&&Number.isSafeInteger(home.unit)&&wards[home.unit]?.city===city){
  if(p.homeTitle&&Number.isSafeInteger(p.homeTitle.paid)&&p.homeTitle.paid>0)return 'registered-owner';
  if(!p.homeTitle&&Number.isSafeInteger(home.until)&&home.until>s.tick)return 'active-lease';
 }
 return 'residence-unavailable';
}
const history=p=>Array.isArray(p?.municipalCases)?p.municipalCases:[];
const current=(p,c)=>citizen(p)&&generation(p)===c.generation&&p.cid===c.cid;
const publicCase=c=>({id:c.id,city:c.city,kind:c.kind,status:c.status,revision:c.revision,submittedAt:c.submittedAt,...(c.resolvedAt!=null?{resolvedAt:c.resolvedAt}:{}),...(c.reason?{reason:c.reason}:{})});
function lookup(s,caseId){for(const [uid,p] of Object.entries(s.people??{})){const c=history(p).find(q=>q.id===caseId);if(c)return {uid,p,c}}return null}
export function municipalView(s,id,focus=[]){
 const p=own(s,id);if(!citizen(p))return {available:false};
 const cities=Array.isArray(focus)?focus.filter(cityValid).slice(0,3):[];
 const ownCases=history(p).filter(c=>current(p,c)).map(publicCase);
 const workCity=Number.isInteger(p.firm)&&p.firm%12===0?Math.floor(p.firm/12):null;
 const mayReview=cityValid(workCity)&&!!clerk(s,id,workCity);
 let queue=[];
 if(mayReview)for(const [uid,person] of Object.entries(s.people??{})){
  if(uid===id)continue;
  for(const c of history(person))if(c.city===workCity&&c.status==='submitted'&&current(person,c))queue.push(publicCase(c))
 }
 queue.sort((a,b)=>a.id-b.id);
 // Existing NPC slots only, no inferred attendance or claimed actions.
 const offices=[...new Set([...cities,...(cityValid(workCity)?[workCity]:[])])].map(city=>{
  const f=site(s,city),available=isCivic(f,city);
  return {city,available,existingNpcSlots:available?[1,2].filter(role=>!!s.npcs?.[(city*12)*5+role]).length:0,
   verifiedNpcOnDuty:null,signedInHumanClerks:available?(f.staff??[]).filter(uid=>!!clerk(s,uid,city)).length:0,
   verifiedHumanAtWorkstation:null,humanAttendanceRequiresFreshPresence:true};
 });
 return {available:true,ownCases,queue:queue.slice(0,32),mayReview:mayReview?workCity:null,offices};
}
export function municipalFormalAct(s,id,a,spot,check){
 const p=own(s,id);check(citizen(p)&&municipalAction(a),'需要正式在世角色');
 check(a.scope&&/^[a-f0-9]{64}$/.test(a.scope),'需要当前正式角色范围');
 const {city}=a;check(cityValid(city)&&isCivic(site(s,city),city),'本市政务窗口未开放');
 const allowed=a.op==='municipal-submit'?['type','op','scope','request','city','kind']:['type','op','scope','request','city','caseId','revision'];
 check(Object.keys(a).every(k=>allowed.includes(k)),'办件参数无效');
 if(a.op==='municipal-submit'){
  check(near(spot,city,[420,250],85),'请步行到本市一楼政务窗口');
  check(kinds.has(a.kind),'未知办件类别');
  const cases=history(p);
  check(cases.length<20,'办件记录容量已满，请保留已有回执并联系客服');
  check(!cases.some(c=>current(p,c)&&c.city===city&&c.kind===a.kind&&c.status==='submitted'),'已有相同待办申请');
  const active=Object.values(s.people??{}).reduce((n,v)=>n+history(v).filter(c=>c.city===city&&c.status==='submitted'&&current(v,c)).length,0);
  check(active<32,'本市窗口待办已满，请稍后再试');
  const next=(s.municipalCaseSerial??0)+1;check(Number.isSafeInteger(next)&&next>0,'办件编号不可用');
  p.municipalCases=[...cases,{id:next,city,kind:a.kind,status:'submitted',revision:0,submittedAt:s.now,generation:generation(p),cid:p.cid}];
  s.municipalCaseSerial=next;
  return [0,'已递交正式办件 '+next+' 号，等待实际在岗人员审核'];
 }
 check(Number.isSafeInteger(a.caseId)&&a.caseId>0&&Number.isSafeInteger(a.revision)&&a.revision>=0,'请核对办件编号及版本');
 const found=lookup(s,a.caseId),c=found?.c;
 check(c&&c.city===city&&c.status==='submitted'&&c.revision===a.revision&&current(found.p,c),'办件已变更或角色身份已失效');
 if(a.op==='municipal-withdraw'){
  check(found.uid===id&&near(spot,city,[420,250],85),'只有本人在原窗口可撤回');
  c.status='withdrawn';c.revision++;c.resolvedAt=s.now;
  return [0,'已撤回办件 '+c.id+' 号'];
 }
 const employee=clerk(s,id,city);
 check(found.uid!==id&&employee&&near(spot,city,desk[employee.role]),'需本市实际在岗办事员或审核员到指定工作位');
 const proof=evidence(s,found.p,c.kind,city),accepted=!proof.endsWith('-unavailable');
 c.status=accepted?'accepted-for-review':'returned-incomplete';c.reason=proof;c.revision++;c.resolvedAt=s.now;
 // A receipt is not approval of address changes, title transfer or new ID.
 return [0,accepted?'材料受理完成，已生成正式回执':'缺少当前角色材料，已退回补件'];
}
