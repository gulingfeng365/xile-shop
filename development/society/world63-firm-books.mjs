import {postPnl} from './enterprise.mjs';

// Native employers have cash and a roster, not a licensed storefront's ACL,
// price history or executive list. Reuse the existing P&L calculation without
// manufacturing those fields or another balance. Only post observed flows.
export function recordOperations(firm,posting,cashBefore=firm.cash){
 const book={cash:cashBefore,pnl:firm.pnl};
 const pnl=postPnl(book,posting);
 if(![pnl.revenue,pnl.wages,pnl.costs,pnl.netProfit].every(Number.isSafeInteger))
  throw Error('企业账目超出范围');
 firm.pnl=pnl;
}

// Observe a bounded block of existing sales, purchases or service payments.
// These older handlers transfer funds internally. Never wrap financing,
// founding, distributions, capital expenditure, takeovers or a whole tick:
// those change cash without operating income. This hook posts no cash.
export function observeTrading(s,enabled){
 if(!enabled)return;
 const firms=enabled instanceof Set?[...enabled]:s.firms;
 const before=firms.map(f=>f.cash);
 return ()=>{
  for(let i=0;i<before.length;i++){
   const firm=firms[i],amount=firm.cash-before[i];
   if(amount)recordOperations(firm,amount>0?{revenue:amount}:{costs:-amount},before[i])
  }
 }
}

// Retain each handler's return value and any extra schedule arguments.
export function withTradingBooks(operation,enabled=true){
 return (s,...args)=>{
  const post=observeTrading(s,enabled);
  const result=operation(s,...args);
  post();
  return result
 }
}

export function operationsSummary(firm){
 const book=firm.pnl;
 return book?{revenue:book.revenue,wages:book.wages,costs:book.costs,netProfit:book.netProfit}:null;
}
