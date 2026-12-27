import {postPnl} from './enterprise.mjs';

// Native employers have cash and a roster, not a licensed storefront's ACL,
// price history or executive list. Reuse the existing P&L calculation without
// manufacturing those fields or another balance. Only post observed flows.
export function recordOperations(firm,posting){
 const book={cash:firm.cash,pnl:firm.pnl};
 const pnl=postPnl(book,posting);
 if(![pnl.revenue,pnl.wages,pnl.costs,pnl.netProfit].every(Number.isSafeInteger))
  throw Error('企业账目超出范围');
 firm.pnl=pnl;
}

export function operationsSummary(firm){
 const book=firm.pnl;
 return book?{revenue:book.revenue,wages:book.wages,costs:book.costs,netProfit:book.netProfit}:null;
}
