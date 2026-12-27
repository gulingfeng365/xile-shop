import {towns} from './city2d-jobs.js';

// All prices, access decisions and questions come from the society response.
// The map's action helper supplies its usual identity and replay protection.
export function careerPanel({data,city,body,el,button,card,action,show}){
 const {career,me,firms,account}=data;
 if(!career)return;
 const busy=!!(me.work||me.assignment||me.tram||me.ride);
 const q=career.question,exhausted=(me.energy??70)<(q?.hint?1:2);
 const count=career.courses.filter(c=>c.earned).length;
 const bio=card('我的履历',career.education+' · 完成 '+career.experience+' 班 · 已获 '+count+' 项资格');
 el(bio,'small','同行业每完成 3 班，班薪增加 1，最多增加 2。高中学历和对口实训各加 1，岗位考核通过另加 1，持岗位所需资格加 2。');
 const path=career.progress;
 if(path){
  const needs=[];
  if(path.waiting)needs.push('单位完成研发');
  if(!path.held)needs.push(q?.course===path.course?'通过'+path.label+'考核':'取得'+path.label);
  if(path.shifts)needs.push('高中毕业或同行业再做 '+path.shifts+' 班');
  el(bio,'p',path.title+' · '+needs.join('、')+'后，预计每班多 '+path.extra+' 元。');
  const recover=path.breakEven&&q?.course!==path.course?'自费学费约需 '+path.breakEven+' 个加薪班次收回。':'';
  el(bio,'small',recover+'按当前合同与资历估算，在做的班次仍按原薪结算。')
 }
 if(towns.length>3)button(bio,'查看学业',()=>show(11));
 button(bio,'查看招聘与班薪',()=>show(1));
 if(busy||exhausted)el(bio,'p',busy?'下班或结束营运后可以进修。':'体力不足，先补充体力。');
 const grant=career.training;
 if(grant){
  const {plan,firm,round,from,until}=grant;
  const box=card('集体合同 · 转岗培训',firms[firm].name+'为'+plan.title+'提供 1 个'+plan.label+'名额，剩余 '+(until-data.tick)+' 班。');
  el(box,'small','由单位支付 '+plan.price+' 元给'+firms[plan.provider].name+'。报名后占用本期名额，仍须通过考核。');
  if(grant.blocked)el(box,'p',grant.blocked);
  action(box,'用合同名额报名 · 个人支付 0 元','career',
   {op:'sponsored',firm,round,from,plan},busy||exhausted||!!grant.blocked);
  button(box,'查看集体合同',()=>show(16))
 }
 if(q){
  const box=card(q.label+' · 第 '+(q.passed+1)+' / '+q.total+' 题',q.title);
  if(q.sponsor!=null)el(box,'small','学费已由'+firms[q.sponsor].name+'支付。');
  if(q.hint)el(box,'p','社群带练 · '+q.hint);
  q.choices.forEach((label,answer)=>action(box,label,'career',
   {op:'answer',ticket:q.ticket,answer},busy||exhausted));
  el(box,'small',(q.hint?'本期结束前，本题首次作答只消耗 1 点体力。':'每次作答消耗 2 点体力。')+'答错可重试，不再收取学费。');
  if(!q.hint&&data.activities){
   const target=data.activities.choices.find(c=>c.lesson===q.label);
   if(target)button(box,'去'+target.name+'找带练',()=>show(17))
  }
 }else{
  el(body,'h3','职业进修');
  for(const course of career.courses){
   const f=firms[city*12+course.sector];
   const box=card(course.label+(course.earned?' · 已取得':''),course.use);
   if(course.optional?.length)el(box,'small',course.optional.join('、')+'可选修，持证每班另加 1 元。');
   if(course.earned){
    const {provider,paid,attempts,sponsor}=course.certificate;
    el(box,'small',firms[provider].name+' · 作答 '+attempts+' 次 · '+(sponsor==null?'本人':firms[sponsor].name)+'已付学费 '+paid+' 元');
    if(course.certificate.assisted)el(box,'small','社群带练帮助复习 '+course.certificate.assisted+' 次。');
    if(data.activities)button(box,'去社群带练'+course.label,()=>show(17));
    if(course.key==='driving')button(box,'前往车队',()=>show(9));
    if(course.key==='english'&&towns.length>3)button(box,'参加社团',()=>show(12));
    continue;
   }
   const available=f?.open&&!f.sealed;
   const funded=account&&!account.frozen&&account.deposit>=course.price;
   el(box,'small',(f?.name??'本地机构')+' · 两题考核 · 每次作答消耗 2 点体力');
   const liquid=data.finance?.loan?.weekAhead?.free;
   if(available&&funded&&Number.isSafeInteger(liquid)&&liquid<course.price){
    el(box,'p','自费后，未来七日含已到期还款还差 '+(course.price-liquid)+' 元。');
    button(box,'查看还款日历',()=>show(14))
   }
   action(box,(grant?.plan.course===course.key?'自费报名':'报名')+course.label+' · '+course.price+' 联邦币','career',
    {op:'enroll',course:course.key,city,price:course.price},busy||exhausted||!available||!funded);
   if(!available||!funded)el(box,'small',!available?'机构暂停招生。':'请先检查存款余额和账户状态。');
  }
 }
 el(body,'h3',towns[city]+' · 产业升级');
 const local=career.firms.filter(row=>firms[row.firm]?.city===city);
 const own=local.filter(row=>firms[row.firm].mine);
 if(!own.length){
  const box=card('研发与转岗','经营零售、制造、物流或农业企业后，可投入研发。新岗位接替原岗位，在职员工可保留原职并进修。');
  button(box,'查看企业',()=>show(2));
 }
 for(const row of own){
  const {firm,industry,level,project,next}=row,f=firms[firm];
  const box=card(f.name+' · '+industry,'已完成 '+level+' / 2 阶段，普通生产每批基础产量 '+(2+level)+' 份。');
  if(f.sector===7)el(box,'small','独立质检批次沿用原工艺与保留数量。');
  if(level)el(box,'p','转岗方向 · '+row.roles.join('、'));
  if(project){
   el(box,'p',project.name+' · 研发进度 '+project.progress+' / '+project.effort);
   const bar=el(box,'progress');bar.max=project.effort;bar.value=project.progress;
   bar.setAttribute('aria-label',project.name+'研发进度');
   el(box,'small','完成后新增'+project.title+'。停业或相关岗位罢工时暂停，复工后继续。');
  }else if(next){
   el(box,'p',next.name+' · 每批多产 1 份，'+next.oldTitle+'逐步转为'+next.title+'。');
   el(box,'small','新岗需要'+next.skill+(next.level===2?'，并需高中毕业或同行业完成 3 班':'')+'。');
   el(box,'small','每班推进 1 / '+next.effort+'，对口人才可加速。企业现有 '+f.cash+' 联邦币，需预留 '+next.reserve+'，收款方为'+firms[next.provider].name+'。');
   action(box,'研发'+next.name+' · 企业支付 '+next.price,'career',
    {op:'research',firm,round:next.round,level:next.level,provider:next.provider,providerRound:next.providerRound,
     price:next.price},f.cash<next.reserve+next.price);
  }else el(box,'small',level===2?'已具备向本市同行提供技术服务的能力。':'企业或本市研发机构暂停营业。');
  if(row.payments.length){
   const history=el(box,'details');el(history,'summary','本轮经营的研发支出');
   for(const p of row.payments)el(history,'p',p.name+' · 向'+firms[p.provider].name+'支付 '+p.price+' 联邦币');
  }
 }
 const peers=local.filter(row=>!firms[row.firm].mine);
 if(peers.length){
  const box=card('本地产业动向',peers.length+' 家其他企业已完成技术升级。');
  for(const r of peers)el(box,'small',firms[r.firm].name+' · '+r.industry+' · '+r.roles.join('、'));
 }
}
