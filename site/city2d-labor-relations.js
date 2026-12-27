// All eligibility, deadlines and wage figures come from the same society
// snapshot as the jobs panel. The server authenticates and recounts each vote.
const labels={ballot:'会员表决',talk:'工资协商',counter:'还价表决',strike:'罢工'};
export function laborPanel({data,city,button,card,el,action,show}){
 const {labor,firms,tick}=data;
 if(!labor)return;
 const own=labor.units.filter(x=>x.eligible||x.owner);
 const intro=card('工会与集体合同',own.length?'每个岗位只计一人。候补职工须在近三天实际领薪，经营者不参加职工表决。':'入职后可成立本单位工会。自己经营的企业也会在这里收到加薪议案。');
 button(intro,'查看招聘',()=>show(1));
 button(intro,'查看企业',()=>show(2));
 for(const u of own){
  const f=firms[u.firm],d=u.dispute;
  const box=card(f.name+' · '+(u.owner?'经营者':u.member?'工会会员':'职工'),
   (u.union||'尚未组建工会')+' · 会员 '+u.total+' / '+u.workers+' 人');
  if(u.owner){
   el(box,'p','每六班用工净支出 · 本期 '+u.costs.today+' 元，上期 '+u.costs.previous+' 元。含工资预留，提前结算退回部分已冲减。');
   el(box,'small','扣除下期债务、租金、进料与工资周转后，可谈每班加薪至多 '+u.costs.maximum+' 元。签约时不扣款。')
  }
  if(!f.open||f.sealed){el(box,'p','单位暂停营业。');continue}
  const send=(label,op,fields={},disabled=false)=>action(box,label,'labor',
   {firm:u.firm,round:u.round,revision:u.revision,op,...fields},disabled);
  if(u.eligible)send(u.member?'退出工会':u.union?'加入工会':'组建并加入工会',u.member?'leave':'join');
  const course=u.training??d?.training;
  if(course){
   el(box,'p','转岗培训 · '+course.title+' · '+course.label);
   el(box,'small',course.usedAt!=null?'名额已使用，单位已向'+firms[course.provider].name+'支付 '+course.price+' 元。':
    '限该岗位一人。实际报名时，单位从周转金外向'+firms[course.provider].name+'支付 '+course.price+' 元。还价仅调整工资。');
   if(u.training&&course.usedAt==null&&data.me?.firm===u.firm&&data.me.role===course.role)
    button(box,'查看合同培训资格',()=>show(15))
  }
  if(u.bonus){
   el(box,'p','集体合同 · 新班次每班加薪 '+u.bonus+' 元，剩余 '+(u.until-tick)+' 班。');
   el(box,'small','本单位所有岗位适用，已接班的工资不变。')
  }else if(d){
   el(box,'p',labels[d.stage]+' · 诉求每班加薪 '+d.raise+' 元，剩余 '+(d.until-tick)+' 班。');
   if(d.stage==='counter')el(box,'p','经营者还价 · 每班加薪 '+d.offer+' 元。若未通过，原议案的赞成者将停工三班。');
   if(d.stage==='strike')el(box,'p',u.striking+' 个岗位停工。达成合同将提前复工，已开班的工资照常结清。');
   if(d.yes!=null)el(box,'small','赞成 '+d.yes+' 票，待投 '+d.pending+' 票，通过需 '+u.target+' 票。');
   if(d.canVote){
    if(d.stage==='ballot')el(box,'p','赞成即同意在协商失败时停工三班。');
    send('投赞成票','vote',{yes:true});send('投反对票','vote',{yes:false})
   }
   if(u.owner&&['talk','strike'].includes(d.stage)){
    send('接受加薪 · 签约七天','accept',{},d.raise>u.costs.maximum);
    if(d.stage==='talk'){
     for(const raise of [1,2])if(raise<d.raise)send('还价 +'+raise+' 元','counter',{raise},raise>u.costs.maximum);
     send('拒绝 · 进入停工','reject')
    }
   }
  }else if(u.cooldown)el(box,'p','协商冷静期还剩 '+u.cooldown+' 班。');
  else if(u.member){
   if(u.canPropose){
    el(box,'p','发起即投赞成票。通过需 '+u.target+' 票。若未谈妥，赞成者停工三班。');
    for(const raise of [1,2,4])send('提议每班 +'+raise+' 元','propose',{raise});
    for(const plan of u.trainingPlans??[]){
     el(box,'small',plan.title+'可申请一个培训名额，实际报名由单位付 '+plan.price+' 元。');
     send('提议每班 +2 元并资助'+plan.label,'propose',{raise:2,training:plan})
    }
   }else el(box,'p','至少需要 '+u.target+' 名会员才能提出加薪议案。')
  }
  if(u.last)el(box,'small','最近记录 · '+u.last)
 }
 const local=labor.units.filter(x=>!x.owner&&!x.eligible&&firms[x.firm]?.city===city&&(x.bonus||x.striking));
 if(local.length){
  const list=card('本市其他单位','当前生效的集体合同和停工');
  for(const x of local)el(list,'p',firms[x.firm].name+' · '+(x.bonus?'每班加薪 '+x.bonus+' 元':x.striking+' 个岗位停工'))
 }
}
