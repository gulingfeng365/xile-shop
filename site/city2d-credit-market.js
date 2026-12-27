import {towns,industries} from './city2d-jobs.js';
import {apartment} from './city2d-atlas.js';

const amount=n=>Number.isSafeInteger(n)?n.toLocaleString('zh-CN')+' 元':'待核实';
const during=n=>n%6?n+' 班':n/6+' 游戏日';
const label={current:'正常',late:'逾期',default:'违约'};
const statement=book=>book?'经营收入 '+amount(book.revenue)+' · 工资 '+amount(book.wages)+' · 成本 '+amount(book.costs)+' · 净额 '+amount(book.netProfit):'暂无经营记录';

// All outputs are a preview of the signed quote. The server still decides
// eligibility and the bank still posts the debit. Count prepaid bills once.
export function previewLiquidity(deposit,loan,q){
 if(!Number.isSafeInteger(deposit)||q.op==='business')return;
 const incoming=q.op==='withdraw'||q.op==='redeem';
 const after=deposit+(incoming?q.price:-(q.down??q.price));
 const due=q.weekDue??loan?.weekAhead?.required??0;
 const remaining=Math.max(0,due-(q.op==='repay'?q.price:0));
 return {after,remaining,free:after-remaining}
}

// Local review is deliberately short lived. A refresh, changed quote or
// account change drops it. Only a second, explicit click sends the offer.
export function financePanel({data,city,body,card,button,el,action,show,unit}){
 const {account,firms}=data,settlement=data.linkedSettlement;
 const market=settlement?settlement.finance:data.finance;
 if(!market)return;
 const {tick,revision,credit,loan,term,holding,family}=market;
 const local=q=>firms[q.firm]?.city===city;
 const offers=op=>market.offers.filter(q=>q.op===op);
 let last;
 function review(host,text,q,detail){
  const expense=q.down??(['withdraw','redeem','business'].includes(q.op)?0:q.price);
  const plan=previewLiquidity(account?.deposit,loan,q);
  const blocked=!credit.ready||account?.frozen||!Number.isSafeInteger(account?.deposit)||expense>account.deposit;
  button(host,text,()=>{
   last?.remove();
   const box=last=el(host,'div');
   box.className='creditReview';
   el(box,'b','核对交易');
   el(box,'p',detail);
   if(plan){
    el(box,'p','本人活期 '+amount(account.deposit)+' → '+amount(plan.after));
    if(plan.remaining){
     el(box,'small','本次交易后，未来七日含已到期还需预留 '+amount(plan.remaining)+'。');
     el(box,plan.free<0?'strong':'p',plan.free<0?'按时还款还差 '+amount(-plan.free):'留出还款后可用 '+amount(plan.free))
    }
   }
   const confirm=action(box,'确认'+text,'finance',{...q,tick,revision});
   button(box,'取消',()=>box.remove());
   box.scrollIntoView?.({block:'nearest'});confirm?.focus?.({preventScroll:true})
  },blocked||data.paused);
  if(credit.ready&&account?.deposit<expense)el(host,'small','活期还差 '+amount(expense-account.deposit));
 }
 if(settlement){
  const intro=card('已有合约结算','本人活期 '+amount(account?.deposit)+'。当前仅办理已有合约的支取、还款和投资结算。');
  if(!credit.ready)el(intro,'p','请核对本人银行账户及冻结状态。')
 }else{
  const intro=card('家庭收支 · '+towns[city],'本人活期 '+amount(account?.deposit)+'　定期本金 '+amount(term?.principal??0));
  intro.className='creditSummary';
  el(intro,'p','待还本息 '+amount(loan?.remaining??0)+'　投资本金 '+amount(holding?.principal??0));
  if(family)el(intro,'small','家庭定期合计 '+amount(family.total)+' · '+family.members+' 位成员自愿计入，只有本人能支取自己的存单。');
  else el(intro,'small','仅显示本人存款。双方登记和现有角色均核实后，可选择将定期本金计入家庭合计。');
  const flow=market.statement;
  if(flow){
   const detail=el(intro,'details');
   el(detail,'summary','近七日收支 · 净变动 '+amount(flow.inflow-flow.outflow));
   el(detail,'p','转入 '+amount(flow.inflow)+'，其中领薪 '+amount(flow.wages)+'、支取和投资结算 '+amount(flow.transfersIn)+'。');
   el(detail,'p','转出 '+amount(flow.outflow)+'，其中还贷 '+amount(flow.repayments)+'、学习 '+amount(flow.training)+'、存定期和投资 '+amount(flow.transfersOut)+'。');
   el(detail,'small','仅本人社会账本，'+(flow.limited?'展示最近 '+flow.count+' 笔，未覆盖全部记录。':'共 '+flow.count+' 笔，含资金转存。'))
  }
  const rating=card(credit.grade?'信用评级 '+credit.grade+' · '+credit.score+' 分':'信用评级待核实',
   '近四周现岗位实收工资 '+credit.wageCount+' 班 · 按期结清 '+credit.onTime+' 笔 · 逾期 '+credit.late+' 笔 · 违约 '+credit.defaults+' 笔');
  if(credit.verified)el(rating,'small','原银行信用卡欠款 '+amount(credit.cardDebt)+' · 在贷 '+credit.activeLoans+' 笔。实际领薪和还款记录影响利率。');
  if(credit.factors){
   const detail=el(rating,'details'),f=credit.factors;
   const points=x=>x>0?'+'+x:String(x);
   el(detail,'summary','查看评分依据');
   el(detail,'p','基础 '+f.base+'，实发工资 '+points(f.wages)+'，按期履约 '+points(f.repayment)+'。');
   el(detail,'p','在贷 '+points(f.borrowing)+'，信用卡欠款 '+points(f.card)+'，逾期及违约记录 '+points(f.history)+'，本期逾期 '+points(f.overdue)+'。');
   el(detail,'small','实发工资与履约每次各加 4 分，分别最多加 12 分。履约需经过首期且没有逾期，每 7 个游戏日最多计一次。即时结清只增加结清笔数。');
   if(credit.nextScore&&f.repayment<12)el(detail,'small','距下次可计履约分还需 '+during(credit.nextScore)+'。');
   el(detail,'small','80 分起为 A，65 分起为 B，45 分起为 C，其余为 D。违约未结清或修复期内为 D。')
  }
  if(credit.blocked)el(rating,'p',credit.blocked+(credit.cooldown?' · 还需 '+during(credit.cooldown):''));
 }
 if(loan){
  const d=loan.due-tick;
  const line=loan.kind==='mortgage'?apartment(loan.unit).name:industries[loan.item].product;
  const row=card((loan.kind==='mortgage'?'住房按揭':'消费分期')+' · '+label[loan.status],line+' · '+firms[loan.bank].name);
  const progress=el(row,'progress');progress.max=loan.total;progress.value=loan.paid;
  progress.setAttribute('aria-label','已还 '+loan.paid+'，合计 '+loan.total);
  el(row,'p','本金 '+amount(loan.principal)+' · 固定利息 '+amount(loan.total-loan.principal)+' · 已还 '+amount(loan.paid));
  el(row,'p','第 '+loan.next+' / '+loan.periods+' 期 · '+(d===0?'本班到期':d>0?'剩 '+during(d):'逾期 '+during(-d))+' · 本次应还 '+amount(loan.payment));
  if(loan.weekAhead){
   const w=loan.weekAhead;
   el(row,'p','未来七日及已到期共 '+w.count+' 期 · 需还 '+amount(w.required)+(w.overdue?'，其中逾期 '+w.overdue+' 期':''));
   if(w.free!==null)el(row,'small',w.free<0?'活期还差 '+amount(-w.free)+'，定期需本人另行支取。':'按期还款后活期可用 '+amount(w.free)+'，未计未来工资。')
  }
  for(const q of offers('repay').filter(q=>!q.through))review(row,(q.price===loan.remaining?'结清 ':'还款 ')+amount(q.price),q,
   '汇给'+firms[loan.bank].name+'，还款后剩余 '+amount(loan.remaining-q.price)+'。提前结清按签约本息结算。');
  if(loan.bills?.length){
   const more=el(row,'details');
   el(more,'summary','还款日历 · 还剩 '+loan.bills.length+' 期');
   const choices=offers('repay').filter(q=>q.through);
   if(choices.length){
    const pick=el(more,'select');pick.setAttribute('aria-label','提前还至');
    for(const q of choices)el(pick,'option','还至第 '+q.through+' 期 · 合计 '+amount(q.price)).value=q.through;
    const detail=el(more,'div');
    pick.onchange=()=>{
     detail.replaceChildren();
     const q=choices.find(x=>x.through===Number(pick.value));
     if(q)review(detail,'提前还至第 '+q.through+' 期',q,'本次归还 '+amount(q.price)+'，之后还欠 '+amount(loan.remaining-q.price)+'。提前还款不减免固定利息。')
    };
    pick.onchange()
   }
   for(const bill of loan.bills){
    const left=bill.due-tick;
    const when=left>0?during(left)+'后':left<0?'逾期 '+during(-left):'本班到期';
    el(more,'p','第 '+bill.number+' 期 · '+when+' · '+amount(bill.amount))
   }
  }
  el(row,'small','需手动还款。逾期满两个还款周期记一次违约。按揭结清后才能出售住房。');
 }
 if(holding){
  const h=holding;
  const row=card(firms[h.firm].name+' · 投资凭证',h.ended?'原经营期已结束，本金损失。':'持有期经营净额变化 '+amount(h.change)+' · 预计可收 '+amount(h.amount));
  const q=offers('redeem')[0];
  if(q)review(row,h.ended?'确认损失':'结算 '+amount(q.price),q,'本次收回 '+amount(q.price)+'，结清本笔投资。');
  else el(row,'p',h.due>tick?'距结算 '+during(h.due-tick):'等待复工或企业补足周转金。')
 }
 if(term){
  const row=card((term.shared?'家庭定期':'个人定期')+' · '+amount(term.principal),firms[term.bank].name+' · '+(term.mature?'已到期':'还剩 '+during(term.due-tick))+' · 到期利息 '+amount(term.interest));
  const q=offers('withdraw')[0];
  if(q)review(row,(term.mature?'支取本息 ':'提前支取 ')+amount(q.price),q,term.mature?'本金和利息转入本人活期。':'提前支取只退本金，放弃本期利息。');
  else el(row,'p','银行当前无法兑付，请稍后再试。')
 }
 if(settlement)return;
 const bank=market.banks.find(local);
 if(!bank){el(body,'p','正在获取本市报价，请刷新。');return}
 const desk=card(firms[bank.firm].name,bank.available?'本市剩余授信资金 '+amount(bank.liquidity):'本市银行暂停营业');
 if(!term){
  el(desk,'p','定期七个游戏日，期满收益 1%，每人限一笔。提前取回只退本金。');
  for(const op of ['save','saveFamily'])for(const q of offers(op).filter(local)){
   const shared=q.op==='saveFamily';
   review(desk,(shared?'家庭定期 ':'个人定期 ')+amount(q.price),q,
    '到期可取 '+amount(q.price+q.interest)+'。'+(shared?'同意向已核实的配偶公开本笔本金。配偶不能代取。':'此笔存单仅本人可见。'))
  }
 }
 if(!credit.blocked){
  const goods=offers('consumer').filter(local);
  const row=card('消费分期','每笔限一份现货，首付后商品直接入包。每天一期，固定本息，需手动归还。');
  if(!goods.length)el(row,'small','当前没有可分期的现货。');
  const draw=(box,q,name)=>{
   const text=name+' · 价格 '+amount(q.price)+' · 首付 '+amount(q.down)+' · 借款 '+amount(q.advance)+'，按 '+q.grade+' 级固定费率 '+q.percent+'% 计息，向上取整为 '+amount(q.total-q.advance)+'。分 '+q.periods+' 期共还 '+amount(q.total)+'，每 '+during(q.interval)+' 还一次，首期 '+amount(Math.ceil(q.total/q.periods))+'。';
   el(box,'p',text);
   review(box,(q.op==='mortgage'?'按揭购房':'分期购买')+' · 首付 '+amount(q.down),q,text+'贷款直接支付给卖方。逾期影响信用，满两个还款周期记违约。')
  };
  for(const q of goods)draw(row,q,firms[q.firm].name+' · '+industries[firms[q.firm].sector].product);
  const homes=offers('mortgage').filter(local);
  const house=card('住房按揭','需当前在职、近四周有现岗位实收工资，信用达到 B 级，并有可售房源。按周还款，结清前不可出售。');
  if(homes.length){
   const pick=el(house,'select');pick.setAttribute('aria-label','选择按揭房源');
   const detail=el(house,'div');
   if(unit!=null&&!homes.some(q=>q.unit===unit)){
    el(pick,'option','原房源暂无报价，请重选').value='';
   }
   for(const q of homes)el(pick,'option',apartment(q.unit).name+' · '+amount(q.price)).value=q.unit;
   if(homes.some(q=>q.unit===unit))pick.value=String(unit);
   pick.onchange=()=>{
    detail.replaceChildren();
    const q=pick.value!==''&&homes.find(x=>x.unit===Number(pick.value));
    if(q)draw(detail,q,apartment(q.unit).name)
   };
   pick.onchange()
  }else el(house,'small',!credit.employed||!credit.wageCount?'请先入职并完成领薪。':'暂无可办按揭的房源，请核对住房、评级和本市资金。');
  button(house,'查看公寓交易',()=>show(5));
  if(unit!=null)house.scrollIntoView?.({block:'start'})
 }
 for(const c of market.companies.filter(local)){
  const f=firms[c.firm],q=offers('business').find(x=>x.firm===c.firm);
  const row=card(f.name+' · 企业信用 '+c.grade,'公司资金 '+amount(f.cash)+' · 债务 '+amount(f.debt)+' · 结清 '+c.settled+' 笔 · 违约 '+c.defaults+' 笔');
  el(row,'small',statement(c.operations));
  if(q){
   const detail='借入 '+amount(q.price)+' 到企业，按游戏日自动还 '+amount(q.daily)+'，五期共 '+amount(q.total)+'。若公司资金不足将停业并记录违约。';
   el(row,'p',detail);review(row,'企业融资 '+amount(q.price),q,detail)
  }else el(row,'p',c.installment?'每日从公司扣还 '+amount(c.installment):'暂不符合企业授信条件。');
  button(row,'研发与转岗',()=>show(15))
 }
 if(!holding){
  const row=card('本市企业投资','七个游戏日后可结算。分担持有期经营净额变动的 10%，向零取整。盈利上限 25 元，最多损失全部本金。企业周转金不足时延期兑付，停业或更换经营期会损失本金。');
  const choices=market.ventures.filter(local);
  if(!choices.length)el(row,'small','当前没有可参与的企业。');
  for(const v of choices){
   const q=offers('invest').find(o=>o.firm===v.firm),name=firms[v.firm].name;
   el(row,'p',name);el(row,'small',statement(v.operations));
   review(row,'投资 '+amount(q.price),q,'向'+name+' 投入 '+amount(q.price)+'，不保本，可能损失全部本金。')
  }
 }
}
