// Offline check of a coherent receipt / account / business transition.
// The host owns the snapshots, authenticated actor and the one-world read.
// Do not infer salary, a new asset, beneficiary or output from a cash delta.
import {check,sum} from './calibration.mjs';
import {add,requireInt} from './money.mjs';
const signed=n=>requireInt(n,Number.MIN_SAFE_INTEGER);
const units=n=>signed(signed(n)*100);
const due=(g,who)=>requireInt(g.dividends.find(d=>d.id===who)?.amount??0);
const totalDue=g=>sum(g.dividends,r=>requireInt(r.amount));
const peerCash=state=>sum(state.firms,f=>requireInt(f.cash));
const groupById=(s,id)=>s.associations?.find(g=>g.id===id);
const results=['ownerFunding','ownerWithdrawal','memberAllocation','memberReceived','inputPurchase',
  'constructionPaid','cashChange','businessChange','supplierChange','pendingChange'];

function classification({before,after,receipt:r}){
  const a=before.state,b=after.state,who=r.actor;
  check(typeof who==='string'&&who&&who===before.account&&who===after.account&&
    requireInt(after.version,1)===requireInt(before.version,1)+1&&after.version===r.version&&
    requireInt(r.world_ms)===b.now&&a.now===b.now&&a.tick===b.tick&&
    requireInt(after.balance)-requireInt(before.balance)===signed(r.delta),'unmatched bank or period');
  const c=JSON.parse(r.command);
  check(typeof r.request_id==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(r.request_id)&&
    c.request===r.request_id,'receipt identity');
  const q=Object.fromEntries(results.map(k=>[k,0]));
  q.cashChange=r.delta;
  q.supplierChange=signed(peerCash(b)-peerCash(a));
  if(c.type==='enterprise'){
    const x=a.enterprises?.[c.id],y=b.enterprises?.[c.id];
    check(y?.owner===who&&(!x||x.owner===who&&x.number===y.number)&&
      (c.op==='register')===!x,'shop source');
    q.businessChange=requireInt(y.cash)-requireInt(x?.cash??0);
    for(const k of ['revenue','wages'])check(y.pnl[k]===(x?.pnl[k]??0),'mixed business operation');
    if(c.op==='register'||c.op==='deposit')q.ownerFunding=requireInt(-r.delta,1);
    else if(c.op==='withdraw')q.ownerWithdrawal=requireInt(r.delta,1);
    else if(c.op==='order'){
      check(!x.delivery&&y.delivery?.due>b.now&&y.delivery.source&&y.delivery.carrier&&
        q.supplierChange===-q.businessChange,'unverified supplier settlement');
      q.inputPurchase=requireInt(q.supplierChange,1);
    }else check(c.op==='open'&&!x.open&&y.open,'unclassified shop event');
    check(y.pnl.costs-(x?.pnl.costs??0)===q.inputPurchase&&
      q.businessChange===q.ownerFunding-q.ownerWithdrawal-q.inputPurchase,'shop cost or contribution');
  }else if(c.type==='association'){
    if(c.op==='create'){
      check(b.associations.length===(a.associations?.length??0)+1&&b.associations.at(-1).owner===who&&
        b.associations.at(-1).cash===0,'entity opening');
    }else{
      const x=groupById(a,c.group),y=groupById(b,c.group);
      check(x?.members.includes(who)&&y?.members.includes(who)&&x.owner===y.owner,'wrong membership');
      q.businessChange=requireInt(y.cash)-requireInt(x.cash);
      q.pendingChange=signed(totalDue(y)-totalDue(x));
      const change=due(y,who)-due(x,who);
      if(c.op==='register'||c.op==='fund'){
        check(!q.pendingChange&&change===0&&q.businessChange===-r.delta,'group funding');
        q.ownerFunding=requireInt(-r.delta,1);
      }else if(c.op==='dividend'){
        check(!r.delta&&x.owner===who&&q.pendingChange===-q.businessChange,'allocation balance');
        q.memberAllocation=requireInt(q.pendingChange,1);
      }else if(c.op==='claim'){
        check(!q.businessChange&&q.pendingChange===change&&change===-r.delta&&!due(y,who),'claim balance');
        q.memberReceived=requireInt(r.delta,1);
      }else check(false,'unclassified group event');
    }
  }else{
    const job=b.development?.[c.id];
    check(c.type==='develop'&&Number.isInteger(c.kind)&&c.kind>=0&&job?.kind===c.kind&&
      !['open','building'].includes(a.development?.[c.id]?.phase)&&job.phase==='building'&&
      job.until>b.now&&q.supplierChange===-r.delta,'unclassified project');
    const builders=b.firms.map((f,i)=>({f,prev:a.firms[i]}))
      .filter(({f,prev})=>f.name===job.builder&&f.cash-prev.cash===-r.delta&&f.stock===prev.stock-1);
    check(builders.length===1,'unverified construction counterparty');
    q.constructionPaid=requireInt(-r.delta,1);
  }
  check(q.cashChange===q.ownerWithdrawal+q.memberReceived-q.ownerFunding-q.constructionPaid&&
    q.supplierChange===q.inputPurchase+q.constructionPaid&&
    add(q.cashChange,q.businessChange,q.supplierChange,q.pendingChange)===0,'cash conservation');
  return Object.fromEntries(results.map(k=>[k,units(q[k])]));
}

// One coherent extraction only. Failed or conflicting reads never replace
// an earlier record. Downstream published outputs must omit individual IDs.
export function useSample(){
  const records=new Map(),versions=new Set();
  function read(pair){
    const q=classification(pair),r=pair.receipt;
    const key=JSON.stringify([r.actor,r.request_id]);
    const tag=JSON.stringify([r.version,r.command,r.world_ms,pair.before.balance,pair.after.balance,q]);
    if(records.has(key)){
      check(tag===records.get(key).tag,'conflicting payment');
      return 'replay';
    }
    check(!versions.has(r.version),'competing payments in one transition');
    records.set(key,{tag,q});
    versions.add(r.version);
    return 'observed';
  }
  function totals(){
    const rows=[...records.values()];
    return {formal:false,scope:'isolated settled sample',unit:'cent-v2',receipts:rows.length,
      ...Object.fromEntries(results.map(k=>[k,rows.reduce((t,r)=>add(t,r.q[k]),0)])),
      fixedFormation:null,proprietorIncome:null,nationalEstimates:null};
  }
  return {read,totals};
}
