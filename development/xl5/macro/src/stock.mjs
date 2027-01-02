// Reconcile a single period of SKU stocks from existing receipts. Never
// infer a missing counterparty; internal flows cancel only as matched pairs.
import {requireInt,add} from './money.mjs';
export function checkStocks(rows){
  if(!Array.isArray(rows)||!rows.length)throw Error('missing stocks');
  const ids=new Set(),moves=new Map(),totals=new Map();
  const period=rows[0].period;
  const valid=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,72}$/.test(k);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw Error('unknown month');
  for(const r of rows){
    const {product,district,unit}=r;
    const id=district+'/'+product;
    if(ids.has(id)||![district,product,unit].every(valid)||r.period!==period)throw Error('stock scope');
    ids.add(id);
    const sums=totals.get(product)??{unit,opening:0,output:0,sales:0,loss:0,closing:0,sent:0,received:0};
    if(sums.unit!==unit)throw Error('inconsistent unit');
    for(const key of ['opening','output','sales','loss','closing'])sums[key]=add(sums[key],requireInt(r[key]));
    let received=0,sent=0;
    for(const line of r.movements){
      const {reference,from,to,units}=line;
      if(![reference,from,to].every(valid)||from===to||from!==district&&to!==district)throw Error('transfer parties');
      requireInt(units,1);
      const stamp=JSON.stringify([from,to,units,product,unit]);
      const counterpart=moves.get(reference);
      if(counterpart){
        if(counterpart.sealed||counterpart.side===district||counterpart.stamp!==stamp)throw Error('conflicting transfer');
        counterpart.sealed=true;
      }else moves.set(reference,{side:district,stamp,sealed:false});
      if(district===to)received=add(received,units);else sent=add(sent,units);
    }
    if(add(r.opening,r.output,received,-r.sales,-sent,-r.loss)!==r.closing)throw Error('inventory gap');
    sums.sent=add(sums.sent,sent);sums.received=add(sums.received,received);
    totals.set(product,sums);
  }
  if([...moves.values()].some(q=>!q.sealed))throw Error('missing transfer partner');
  for(const t of totals.values())if(t.sent!==t.received||t.closing!==add(t.opening,t.output,-t.sales,-t.loss))
    throw Error('national stock gap');
  return totals;
}
