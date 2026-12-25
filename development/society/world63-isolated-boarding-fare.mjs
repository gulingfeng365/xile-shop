// Offline read adapter. The append-only revenue journal is the authoritative
// income side of the private wallet debit, not another spendable balance.
// Fold it into the existing #48 opening books; never repost on GET/restart.
import {assertPnlBalanced,settleFirmPeriod} from './enterprise.mjs';
export async function isolatedTransitBooks(db,{domain,epoch,operator}){
 const {results:rows}=await db.prepare(`SELECT o.opening_book,j.period,j.income FROM isolated_fare_operators o
 LEFT JOIN (SELECT domain,epoch,operator,period,sum(amount) income FROM isolated_boarding_revenue
 WHERE domain=? AND epoch=? AND operator=? GROUP BY domain,epoch,operator,period) j
 USING(domain,epoch,operator) WHERE o.domain=? AND o.epoch=? AND o.operator=? ORDER BY j.period`)
 .bind(domain,epoch,operator,domain,epoch,operator).all();
 if(!rows.length)return null;
 const firm=JSON.parse(rows[0].opening_book);
 for(const {period,income} of rows)if(income!==null){
  if(!Number.isSafeInteger(income)||income<=0||!Number.isSafeInteger(firm.cash+income)||
    !Number.isSafeInteger(firm.pnl.revenue+income)||!Number.isSafeInteger(firm.pnl.netProfit+income))throw Error('unsafe-income-total');
  settleFirmPeriod(firm,{revenue:income},period);
 }
 return assertPnlBalanced(firm);
}
