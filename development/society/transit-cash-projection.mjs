// Read-only transit cash projection. No bank, Worker write, or tariff logic.
// Consumers must build normalized rows from committed authoritative postings.
// Quotes, demand, service kilometres, and estimated rates are not postings.
export const transitCashCategories=Object.freeze(['fare','subsidy','electricity','fuel','payroll','maintenance']);
export const enterpriseOperatingCategories=Object.freeze(['sales','serviceRevenue','rentRevenue','subsidy',
 'electricity','fuel','payroll','maintenance','rentExpense','supplies','tax']);
export const financingCashCategories=Object.freeze(['interestIncome','interestExpense','loanDraw','loanPrincipal',
 'ownerInjection','ownerDistribution','investmentInflow','investmentOutflow']);
const income=new Set(['fare','sales','serviceRevenue','rentRevenue','subsidy','interestIncome','loanDraw',
 'ownerInjection','investmentInflow']);
const domains=['bus','metro','enterprise'];
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const ms=v=>Number.isSafeInteger(v)&&v>=0;
const operating=mode=>mode==='enterprise'?enterpriseOperatingCategories:transitCashCategories;
const category=(x,mode)=>operating(mode).includes(x)||financingCashCategories.includes(x);
const newBucket=()=>({postedSubtotal:0,posted:null,entries:0,coverage:'not-connected'});

function normalize(r){
 if(!id(r?.tx)||!id(r.line)||!domains.includes(r.mode)||!category(r.category,r.mode)||!ms(r.at)||
  r.status!=='posted'||r.currency!=='FED'||r.authority!=='existing-paired-ledger'||
  (r.reverses!=null&&(!id(r.reverses)||r.reverses===r.tx))||r.postings?.length!==2)return null;
 const p=r.postings.map(x=>({id:x?.id,account:x?.account,delta:x?.delta}));
 if(p.some(x=>!id(x.id)||!id(x.account)||!Number.isSafeInteger(x.delta)||x.delta===0)||
  p[0].id===p[1].id||p[0].account===p[1].account||p[0].delta!==-p[1].delta)return null;
 p.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 return {tx:r.tx,line:r.line,mode:r.mode,category:r.category,at:r.at,reverses:r.reverses??null,postings:p};
}
function add(a,b){
 const sum=a+b;
 if(!Number.isSafeInteger(sum))throw new RangeError('transit cash total exceeds integer ledger');
 return sum;
}

// line and operatorAccount come from approved route/enterprise registration,
// not a label written by a customer. `coverage` is per-source completeness
// proven by that adapter, not a user-provided flag. Missing sources stay null.
export function projectTransitCash({line,mode,operatorAccount,from,to,rows,coverage={}}){
 if(!id(line)||!domains.includes(mode)||!id(operatorAccount)||!ms(from)||!ms(to)||from>=to)
  throw new TypeError('invalid transit financial slice');
 const warnings=new Set(),raw=new Map(),conflicts=new Set(),seenPostings=new Map(),ledger=new Map(),reversed=new Map();
 const core=operating(mode);
 const all=Object.fromEntries([...core,...financingCashCategories].map(k=>[k,newBucket()]));
 for(const r of rows??[]){
  if(r?.line!==line||r.mode!==mode)continue;
  // Older origins can authenticate a reversal posted within the selected interval.
  if(ms(r.at)&&r.at>=to)continue;
  const n=normalize(r);
  if(!n){warnings.add('unverified-or-unbalanced');continue}
  const past=raw.get(n.tx);
  if(past&&JSON.stringify(past)!==JSON.stringify(n))conflicts.add(n.tx);
  else if(!past)raw.set(n.tx,n);
 }
 for(const [tx,r] of raw){
  for(const x of r.postings){
   const prev=seenPostings.get(x.id);
   if(prev&&prev!==tx){conflicts.add(prev);conflicts.add(tx)}
   else seenPostings.set(x.id,tx);
  }
 }
 if(conflicts.size)warnings.add('conflicting-posting-id');
 for(const r of [...raw.values()].sort((a,b)=>a.at-b.at||Number(!!a.reverses)-Number(!!b.reverses)||a.tx.localeCompare(b.tx))){
  if(conflicts.has(r.tx))continue;
  const own=r.postings.find(p=>p.account===operatorAccount);
  const counterparty=r.postings.find(p=>p.account!==operatorAccount);
  if(!own||!counterparty){warnings.add('operator-mismatch');continue}
  if(r.reverses){
   const orig=ledger.get(r.reverses);
   const previously=reversed.get(r.reverses)??0;
   if(!orig||orig.r.reverses||orig.r.category!==r.category||orig.r.at>r.at||
    orig.other!==counterparty.account||Math.sign(orig.delta)===Math.sign(own.delta)||
    previously+Math.abs(own.delta)>Math.abs(orig.delta)){
    warnings.add('invalid-reversal');continue;
   }
   reversed.set(r.reverses,previously+Math.abs(own.delta));
  }else if(income.has(r.category)!==(own.delta>0)){
   warnings.add('wrong-posting-direction');continue;
  }
  ledger.set(r.tx,{r,delta:own.delta,other:counterparty.account});
  if(r.at<from)continue;
  const k=all[r.category];
  // Revenue or costs are each shown positive under their own headings.
  // A reversal changes its original category's net once, never a second expense.
  k.postedSubtotal=add(k.postedSubtotal,income.has(r.category)?own.delta:-own.delta);
  k.entries++;
 }
 for(const [name,b] of Object.entries(all)){
  b.coverage=coverage[name]==='complete'&&!warnings.size?'complete':b.entries?'partial':'not-connected';
  if(b.coverage==='complete')b.posted=b.postedSubtotal;
  if(!b.entries&&b.coverage!=='complete')b.postedSubtotal=null;
 }
 const buckets=core.map(k=>[k,all[k]]),complete=buckets.every(([,b])=>b.coverage==='complete');
 const partial=(want)=>buckets.filter(([k])=>income.has(k)===want)
  .reduce((a,[,b])=>b.postedSubtotal==null?a:add(a??0,b.postedSubtotal),null);
 const revenue=partial(true),expenses=partial(false);
 const extra=Object.fromEntries(financingCashCategories.map(k=>[k,all[k]]));
 const operatingNet=complete?add(revenue,-expenses):null;
 const netAfterInterest=complete&&extra.interestIncome.posted!=null&&extra.interestExpense.posted!=null?
  add(add(operatingNet,extra.interestIncome.posted),-extra.interestExpense.posted):null;
 return {line,mode,currency:'FED',basis:'posted-cash',from,to,categories:Object.fromEntries(buckets),financingAndInvestment:extra,
  status:complete?'complete':'partial',postedRevenueSubtotal:revenue,postedExpenseSubtotal:expenses,
  operatingCashNet:operatingNet, cashNetAfterInterest:netAfterInterest,
  warnings:[...warnings].sort()};
}

// Public generic entry point: projectId is the registered company unit,
// route or project, not a label supplied by the actor.
export function projectOperatingCash({projectId,mode='enterprise',...options}){
 if(!id(projectId))throw new TypeError('invalid registered project id');
 const result=projectTransitCash({...options,line:projectId,mode});
 return {...result,projectId};
}
