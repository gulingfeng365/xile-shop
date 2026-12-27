// All amounts are whole game yuan. There is still one spendable account:
// society_post applies the returned delta with this exact snapshot. Contracts
// describe claims, never wallets. No phone-bank or NPC identity is created.
import {remainingBills,paymentWindow} from './world63-linked-budget.mjs';
import {verifiedFamily,familySql} from './world63-household-deposits.mjs';
import {isMarketStock,industries,towns,shiftMs} from '../../site/city2d-jobs.js';
import {wards} from '../../site/city2d-atlas.js';
import {settleHome,homeMarketView} from './home-market.mjs';
import {readOfficialPayEvidence} from './world63-official-pay-evidence.mjs';
import {recordOperations,operationsSummary} from './world63-firm-books.mjs';

const day=6,week=7*day,reserve=480;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const open=f=>f?.open===true&&!f.sealed&&natural(f.cash);
const lender=city=>city*12+3;
const principal=100;
const creditSql=`SELECT b.deposit,b.frozen,coalesce(c.debt,0) cardDebt,
 (SELECT count(*) FROM bank_loans l WHERE l.user_id=b.user_id AND l.closed_at IS NULL) activeLoans
 FROM bank_accounts b LEFT JOIN bank_credit_cards c ON c.user_id=b.user_id WHERE b.user_id=?`;
// An old installation may not have the website credit migrations. Keep access
// to existing repayments, but never assume a missing debt source is empty.
export async function financeFacts(db,user,s,version,settlement=false){
 if(settlement)return {account:await db.prepare('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?').bind(user).first()};
 let account;
 try{account=await db.prepare(creditSql).bind(user).first()}
 catch(e){
  if(!/no such table: (?:main\.)?bank_(credit_cards|loans)\b/i.test(e.message))throw e;
  account=await db.prepare('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?').bind(user).first();
 }
 const paid=await readOfficialPayEvidence(db,user,s.people[user],version);
 const family=await verifiedFamily(db,user,s);
 return {account,paid,family}
}

// Website statements can race a world CAS. Recheck the quoted facts inside
// the original receipt INSERT. No new table, transaction or debit is needed.
export function financeFence(user,{account,family},op){
 const borrowing=['consumer','mortgage','business'].includes(op);
 const sql=borrowing?creditSql:'SELECT deposit,frozen FROM bank_accounts WHERE user_id=?';
 const guard={sql:'EXISTS (SELECT 1 FROM ('+sql+') a WHERE a.frozen=0 AND a.deposit=?'+
  (borrowing?' AND a.cardDebt=? AND a.activeLoans=?':'')+')',
  bind:[user,account.deposit,...(borrowing?[account.cardDebt,account.activeLoans]:[])]}
 if(op==='saveFamily'){
  guard.sql+=' AND EXISTS (SELECT 1 FROM ('+familySql+') f WHERE f.certificate=? AND f.proposer=? AND f.recipient=?)';
  guard.bind.push(user,family.certificate,family.proposer,family.recipient)
 }
 return guard
}
export function quote(f){
 return (f.owner?27:18)+(f.freight||f.received?3:0)+(f.stock<3?6:f.stock>=14&&f.cash>6200?-3:0)
}
// One fulfillment path for cash and installment purchases.
export function buyStock(f,p,price,check,book=false){
 check(open(f)&&isMarketStock(f.sector)&&natural(f.stock)&&f.stock>0,'库存不足或停业');
 check(price===quote(f),'报价已变化，请刷新');
 const count=p.bag[f.sector]??0;
 check(natural(count)&&natural(count+1)&&natural(f.cash+price),'库存或金额超出范围');
 if(book)recordOperations(f,{revenue:price});
 f.cash+=price;f.stock--;p.bag[f.sector]=count+1;
 return [-price,'购入'+industries[f.sector].product+' · '+(-price)]
}
function repayment(loan,tick){
 const {paid,total,periods,interval,start}=loan;
 const next=Math.floor(paid*periods/total)+1;
 const due=start+next*interval,remaining=total-paid;
 const required=Math.max(next,Math.min(periods,Math.floor((tick-start)/interval)));
 const payment=Math.ceil(total*required/periods)-paid;
 const status=tick>=due+2*interval?'default':tick>due?'late':'current';
 return {payment,due,remaining,next,status}
}
function markDelinquency(p,tick){
  const m=p.finance,loan=m?.loan;
  if(!loan)return;
  const {status}=repayment(loan,tick);
  if(status==='current')return;
  if(!loan.late){
   loan.late=true;m.late=(m.late??0)+1;
   p.history.unshift('贷款已逾期，请在「金融」查看并补缴');p.history.length=Math.min(p.history.length,12)
  }
  if(status==='default'&&!loan.defaulted){
   loan.defaulted=true;m.defaults=(m.defaults??0)+1;
   p.history.unshift('贷款违约，暂停新增信贷，补缴后可修复信用');p.history.length=Math.min(p.history.length,12)
  }
}
export function advanceFinance(s){
 for(const p of Object.values(s.people))markDelinquency(p,s.tick)
}
// Retain the standing of contracts settled before the calendar was
// introduced. New immediate payoffs count as settlements, but a rating
// improvement requires real elapsed time and at most one award per week.
const repaidPeriods=m=>m.scoredPeriods??m.onTime??0;
function recordRepayment(m,loan,tick){
 m.scoredPeriods=repaidPeriods(m);
 if(loan.late||tick<loan.start+loan.interval||tick<(m.lastScoredAt??-week)+week)return;
 m.lastScoredAt=tick;
 m.scoredPeriods++
}
function rating(s,id,p,facts){
 const {account:a,paid=[]}=facts,m=p.finance??{};
 const ready=natural(a?.deposit)&&a.frozen===0;
 const verified=ready&&natural(a.cardDebt)&&natural(a.activeLoans);
 const employed=Number.isInteger(p.firm)&&Number.isInteger(p.role)&&!p.suspended&&open(s.firms[p.firm])&&s.firms[p.firm].staff.includes(id);
 const wages=paid.filter(x=>x.firm===p.firm&&x.role===p.role&&x.worldMs<=s.now&&s.now-x.worldMs<=week*4*shiftMs);
 const current=m.loan?repayment(m.loan,s.tick):null;
 const factors=verified?{
  base:68,wages:Math.min(12,wages.length*4),repayment:Math.min(12,repaidPeriods(m)*4),
  borrowing:a.activeLoans?-16:0,card:0-Math.min(20,Math.ceil(a.cardDebt/10)),
  history:0-Math.min(30,(m.late??0)*6+(m.defaults??0)*13),
  overdue:current&&current.status!=='current'?-15:0
 }:null;
 const score=factors?Math.min(100,Math.max(0,Object.values(factors).reduce((v,x)=>v+x,0))):null;
 const grade=!verified?null:m.loan?.defaulted||current?.status==='default'||s.tick<(m.cooldown??0)||score<45?'D':score>=80?'A':score>=65?'B':'C';
 const blocked=!ready?'需本人未冻结的银行账户':!verified?'原银行授信记录暂不可核实':m.loan?'请先结清当前分期':
  a.activeLoans?'请先结清银行已有借款':grade==='D'?'信用修复中，暂缓新增借款':null;
 return {ready,verified,score,grade,blocked,wageCount:wages.length,employed,factors,
  scoredPeriods:repaidPeriods(m),nextScore:Math.max(0,(m.lastScoredAt??-week)+week-s.tick),
  ...(verified?{cardDebt:a.cardDebt,activeLoans:a.activeLoans}:{}),
  onTime:m.onTime??0,late:m.late??0,defaults:m.defaults??0,
  cooldown:Math.max(0,(m.cooldown??0)-s.tick)}
}
function loanTerms(kind,price,grade){
 const housing=kind==='mortgage',advance=Math.min(5400,Math.floor(price*3/4));
 const percent=({A:4,B:6,C:9})[grade]+(housing?0:2);
 const total=advance+Math.ceil(advance*percent/100);
 const periods=housing?24:3,interval=housing?week:day;
 // Quote the first seven days on the same cumulative schedule that will
 // be posted after acceptance. The result is repriced with the other terms.
 const weekDue=Math.ceil(total*Math.min(periods,Math.floor(week/interval))/periods);
 return {advance,down:price-advance,grade,percent,total,periods,interval,weekDue}
}
function corporateGrade(f,tick){
 if(tick<(f.credit?.suspendedUntil??0)||f.reputation<40||f.violations)return 'D';
 const score=f.reputation+Math.min(10,(f.credit?.settled??0)*5)-Math.min(25,(f.credit?.defaults??0)*12);
 return score>=80?'A':score>=60?'B':'C'
}
// Use the company's existing debt, current lender and closure/reopening rules.
// Only additional contract terms live in f.credit. Legacy loans still pay 110.
export function serviceDebt(s,f,bank,book){
 const contract=f.credit?.terms;
 const due=Math.min(f.debt,contract?.daily??110),paid=Math.min(due,f.cash);
 const interest=Math.min(paid,Math.max(0,paid-Math.max(0,f.debt-(contract?.interest??50))));
 if((book||contract)&&interest){
  recordOperations(f,{costs:interest});recordOperations(bank,{revenue:interest})
 }
 f.cash-=paid;bank.cash+=paid;f.debt-=paid;
 if(book||contract){
  const c=f.credit??={};
  if(paid<due){
   c.defaults=(c.defaults??0)+1;c.suspendedUntil=s.tick+week
  }else if(!f.debt)c.settled=(c.settled??0)+1;
  if(!f.debt)delete c.terms
 }
 return paid===due
}
export function closeDebtOnReopening(f,bank){
 const c=f.credit;
 if(!c?.terms)return;
 const interest=Math.min(f.debt,c.terms.interest);
 if(interest>0){
  recordOperations(f,{costs:interest});recordOperations(bank,{revenue:interest})
 }
 delete c.terms
}
function investmentValue(s,h){
 const f=s.firms[h.firm],ended=!f?.open||(f.round??0)!==h.round;
 if(ended)return {ended:true,amount:0,change:-h.principal,redeemable:true};
 const change=(operationsSummary(f)?.netProfit??0)-h.opening;
 // One participation per firm. A holder shares a tenth of the observed
 // operating result, limited to the stake on losses and 25 on gains.
 const amount=Math.max(0,Math.min(h.principal+25,h.principal+Math.trunc(change/10)));
 return {ended:false,change,amount,redeemable:s.tick>=h.due&&open(f)&&f.cash>=amount+80}
}
// Use references from this exact state read only. A later operating round
// never inherits the previous business's outstanding stake.
export function investedFirms(s){
 const firms=new Set();
 for(const p of Object.values(s.people)){
  const h=p.finance?.holding,f=h&&s.firms[h.firm];
  if(f?.open&&(f.round??0)===h.round)firms.add(f)
 }
 return firms.size?firms:null
}
// Derived from claims on the existing characters. A term is never the bank's
// distributable surplus, payroll, input budget or lendable principal. Also
// honour existing claims if an operator temporarily disables new contracts.
export function reservedDeposits(s,invested){
 const reserved=new Map();
 for(const p of Object.values(s.people)){
  const d=p.finance?.term,h=p.finance?.holding;
  if(d)reserved.set(d.bank,(reserved.get(d.bank)??0)+d.principal+d.interest);
  if(invested&&h&&(s.firms[h.firm]?.round??0)===h.round)invested.add(h.firm)
 }
 return reserved
}
export function operatingCash(s,f,held){
 const i=lender(f.city);
 return f===s.firms[i]?Math.max(0,f.cash-((held??reservedDeposits(s)).get(i)??0)):f.cash
}

function quoteList(s,id,cities,facts,homes,settlement=false){
 const p=s.people[id]??{},m=p.finance??{},offers=[];
 // The authority GET normalizes frozen to a boolean; the transaction reads
 // the raw bank column. Both must positively confirm the account is usable.
 const credit=settlement?{ready:natural(facts.account?.deposit)&&[false,0].includes(facts.account.frozen)}:rating(s,id,p,facts);
 const offer=(op,fields)=>offers.push({op,...fields});
 const result={tick:s.tick,revision:m.revision??0,credit,offers};
 if(facts.family)result.family={members:facts.family.members,total:facts.family.total};
 if(m.term){
  const d=m.term,bank=s.firms[d.bank],mature=s.tick>=d.due;
  const amount=d.principal+(mature?d.interest:0);
  result.term={principal:d.principal,bank:d.bank,due:d.due,interest:d.interest,mature,amount,
   shared:!!d.family&&d.family===facts.family?.key};
  if(open(bank)&&bank.cash>=amount)offer('withdraw',{firm:d.bank,price:amount})
 }
 if(m.loan){
  const payment=repayment(m.loan,s.tick),bank=s.firms[m.loan.bank];
  const bills=remainingBills(m.loan);
  const weekAhead=paymentWindow(bills,s.tick,week,credit.ready?facts.account.deposit:null);
  result.loan={...m.loan,...payment,bills,weekAhead};
  if(natural(bank?.cash)&&natural(bank.cash+payment.remaining)){
   offer('repay',{firm:m.loan.bank,price:payment.payment});
   if(payment.remaining>payment.payment)offer('repay',{firm:m.loan.bank,price:payment.remaining});
   for(const bill of bills)if(bill.through>payment.payment&&bill.through<payment.remaining)
    offer('repay',{firm:m.loan.bank,price:bill.through,through:bill.number})
  }
 }
 if(m.holding){
  const h=m.holding,v=investmentValue(s,h);
  result.holding={...h,...v};
  if(v.redeemable)offer('redeem',{firm:h.firm,price:v.amount,round:h.round})
 }
 if(settlement)return result;
 const invested=new Set(),reserved=reservedDeposits(s,invested);
 Object.assign(result,{banks:[],companies:[],ventures:[]});
 for(const city of cities){
  if(!natural(city)||!towns[city])continue;
  const i=lender(city),bank=s.firms[i];
  const liquidity=open(bank)?Math.max(0,operatingCash(s,bank,reserved)-reserve):0;
  result.banks.push({firm:i,liquidity,available:open(bank)});
  if(open(bank)&&!m.term&&liquidity>=5){
   for(const price of [100,500]){
    const term={firm:i,price,interest:price/100,due:s.tick+week};
    offer('save',term);
    if(facts.family)offer('saveFamily',{...term,family:facts.family.key})
   }
  }
  if(!credit.blocked&&credit.employed&&credit.wageCount>0&&credit.grade!=='C'&&homes){
   for(const [unit,,price] of homes.quotes){
    if(wards[unit]?.city!==city)continue;
    const terms=loanTerms('mortgage',price,credit.grade);
    if(terms.advance<=liquidity)offer('mortgage',{firm:i,unit,price,homeRevision:homes.revision,...terms})
   }
  }
  for(const [firm,f] of s.firms.entries()){
   if(f.city!==city)continue;
   if(f.owner===id){
    const grade=corporateGrade(f,s.tick);
    result.companies.push({firm,grade,installment:f.debt?Math.min(f.debt,f.credit?.terms?.daily??110):0,
     defaults:f.credit?.defaults??0,settled:f.credit?.settled??0,operations:operationsSummary(f)});
    if(credit.verified&&!f.debt&&open(f)&&f!==bank&&grade!=='D'&&liquidity>=500){
     const daily=({A:106,B:110,C:115})[grade];
     offer('business',{firm,round:f.round??0,grade,price:500,total:5*daily,daily})
    }
   }
   if(!open(f)||!isMarketStock(f.sector))continue;
   if(natural(f.stock)&&f.stock>0&&!credit.blocked&&f.owner!==id){
    const price=quote(f),terms=loanTerms('consumer',price,credit.grade);
    if(terms.advance<=liquidity)offer('consumer',{firm,price,round:f.round??0,...terms})
   }
   // Private owners never receive an unrequested investor or liability.
   if(!m.holding&&!invested.has(firm)&&(!f.owner||f.founder!=null||f.collective)&&!f.debt){
    const operations=operationsSummary(f);
    result.ventures.push({firm,operations});
    offer('invest',{firm,round:f.round??0,price:principal,opening:operations?.netProfit??0,due:s.tick+week})
   }
  }
 }
 return result
}
export function financeView(s,id,focus,facts,homes){
 return quoteList(s,id,new Set(focus?.length?focus.slice(0,2):[0]),facts,homes)
}
export function settlementView(s,id,account){
 const m=s.people[id]?.finance;
 if(m?.term||m?.loan||m?.holding)return quoteList(s,id,[],{account},null,true)
}
function equalTerms(a,q){
 const keys=Object.keys(a).filter(k=>!['request','type','scope','tick','revision'].includes(k));
 return keys.length===Object.keys(q).length&&keys.every(k=>Object.hasOwn(q,k)&&q[k]===a[k])
}
export function financeAct(s,id,a,check,facts,homesEnabled,settlement=false){
 const p=s.people[id],m=p.finance??{},f=s.firms[a.firm];
 check(a.type==='finance'&&natural(a.firm)&&f&&natural(a.revision)&&a.revision===(m.revision??0)&&
  a.tick===s.tick&&natural(s.tick+week*25),'金融报价已失效，请刷新');
 check(a.op!=='mortgage'||homesEnabled,'本环境尚未开放住房交易');
 const homes=a.op==='mortgage'?homeMarketView(s,id):null;
 const now=quoteList(s,id,[f.city],facts,homes,settlement);
 check(now.credit.ready,'请检查本人银行账户和冻结状态');
 const q=now.offers.find(v=>equalTerms(a,v));
 check(q,'授信、库存或报价已变化，请重新核对');
 const bank=s.firms[lender(f.city)];
 const delta=q.op==='withdraw'||q.op==='redeem'?q.price:q.op==='business'?0:-(q.down??q.price);
 check(natural(facts.account.deposit+delta),'存款余额不足或金额超出范围');
 check(natural(f.cash+(q.op==='withdraw'||q.op==='redeem'?-q.price:q.price)),'企业资金不足或金额超出范围');
 let message;
 switch(q.op){
 case 'save':case 'saveFamily':
  f.cash+=q.price;
  m.term={principal:q.price,interest:q.interest,bank:q.firm,due:q.due};
  if(q.op==='saveFamily')m.term.family=q.family;
  message=(q.family?'家庭定期':'本人存款转定期')+' '+q.price+' 元，提前支取不计息';break;
 case 'withdraw':
  if(q.price>m.term.principal)recordOperations(f,{costs:q.price-m.term.principal});
  f.cash-=q.price;delete m.term;
  message='定期支取到账 '+q.price+' 元';break;
 case 'mortgage':case 'consumer':{
  const housing=q.op==='mortgage';
  if(housing){
   const seller=s.firms[f.city*12+9],before=seller.cash;
   settleHome(s,id,{type:'homeMarket',op:'buy',unit:q.unit,price:q.price,revision:q.homeRevision},check);
   recordOperations(seller,{revenue:seller.cash-before},before)
  }
  else buyStock(f,p,q.price,check,true);
  // Credit goes straight to the original seller, never through a second
  // spendable balance. The bank delta is only the buyer's down payment.
  bank.cash-=q.advance;
  m.loan={kind:q.op,bank:lender(f.city),start:s.tick,principal:q.advance,total:q.total,
   paid:0,periods:q.periods,interval:q.interval,...(housing?{unit:q.unit,serial:p.homeTitle.serial}:{seller:q.firm,item:f.sector})};
  message=(housing?'按揭购房':'分期购入'+industries[f.sector].product)+' · 首付 '+q.down+' 元，分 '+q.periods+' 期共还 '+q.total+' 元';break
 }
 case 'repay':{
  // A feature may resume after the clock crossed a deadline. A repayment
  // on that same tick must still reflect the missed payment exactly once.
  markDelinquency(p,s.tick);
  const d=m.loan,interest=Math.max(0,q.price-Math.max(0,d.principal-d.paid));
  if(interest)recordOperations(f,{revenue:interest});
  f.cash+=q.price;d.paid+=q.price;
  recordRepayment(m,d,s.tick);
  if(d.paid===d.total){
   if(d.defaulted)m.cooldown=s.tick+week;
   if(!d.late)m.onTime=(m.onTime??0)+1;
   delete m.loan
  }
  message='已还款 '+q.price+' 元 · '+(m.loan?'余 '+(d.total-d.paid)+' 元':'本息结清');break
 }
 case 'business':
  bank.cash-=q.price;f.cash+=q.price;f.debt=q.total;
  (f.credit??={}).terms={daily:q.daily,interest:q.total-q.price,start:s.tick};
  message=f.name+' 已获融资 '+q.price+' 元，每日还 '+q.daily+' 元，共五期';break;
 case 'invest':
  f.cash+=q.price;m.holding={firm:q.firm,round:q.round,principal:q.price,due:q.due,opening:q.opening};
  message='已向'+f.name+' 投入 '+q.price+' 元，按经营损益结算';break;
 case 'redeem':
  f.cash-=q.price;delete m.holding;message='投资结算到账 '+q.price+' 元';break;
 }
 m.revision=a.revision+1;p.finance=m;
 return [delta,message]
}
