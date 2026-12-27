// The original bank-history index covers this actor's nonzero receipts in
// version order. Do not create a new balance or infer income from a job title.
const receiptCap=128;
const statementSql=`SELECT delta,world_ms AS at,
 CASE WHEN json_valid(command) THEN json_extract(command,'$.type') END AS kind,
 CASE WHEN json_valid(command) THEN json_extract(command,'$.op') END AS op
 FROM society_receipts WHERE actor=? AND delta!=0 AND version<=?
 ORDER BY version DESC LIMIT ?`;
export async function cashStatement(db,user,version,now,windowMs){
 const {results}=await db.prepare(statementSql).bind(user,version,receiptCap+1).all();
 const flows={inflow:0,outflow:0,wages:0,repayments:0,training:0,transfersIn:0,transfersOut:0};
 const start=now-windowMs;
 let count=0;
 for(const {delta,at,kind,op} of results.slice(0,receiptCap)){
  if(!Number.isSafeInteger(at)||at<=start||at>now)continue;
  if(!Number.isSafeInteger(delta))return null;
  count++;
  if(delta>0){
   flows.inflow+=delta;
   if(kind==='pay'||kind==='dutyPay')flows.wages+=delta;
   if(kind==='finance'&&['withdraw','redeem'].includes(op))flows.transfersIn+=delta
  }else{
   flows.outflow-=delta;
   if(kind==='finance'&&op==='repay')flows.repayments-=delta;
   if(kind==='finance'&&['save','saveFamily','invest'].includes(op))flows.transfersOut-=delta;
   if(kind==='career'&&op==='enroll'||kind==='study')flows.training-=delta
  }
 }
 if(!Object.values(flows).every(Number.isSafeInteger))return null;
 return {...flows,count,limited:results.length>receiptCap&&results[receiptCap].at>start}
}

// Round cumulative contractual payments, not individual bills. This leaves
// no rounding balance. A past-due lump sum cannot skip the oldest unpaid bill.
export function remainingBills(loan){
 const {total,paid,periods,start,interval}=loan;
 let covered=paid;
 const bills=[];
 for(let number=1;number<=periods;number++){
  const target=Math.ceil(total*number/periods);
  if(target<=covered)continue;
  bills.push({number,due:start+number*interval,amount:target-covered,through:target-paid});
  covered=target
 }
 return bills
}

export function paymentWindow(bills,tick,window,deposit){
 const due=bills.filter(b=>b.due<=tick+window);
 const required=due.at(-1)?.through??0;
 const overdue=due.filter(b=>b.due<tick).length;
 const free=Number.isSafeInteger(deposit)?deposit-required:null;
 return {required,overdue,count:due.length,free}
}
