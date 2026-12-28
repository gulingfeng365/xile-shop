// In-process test counters for the original :memory: SQLite fixture.
// Reads count returned rows, not SQLite page scans or Cloudflare billing.
import {DatabaseSync} from 'node:sqlite';
import {AsyncLocalStorage} from 'node:async_hooks';
import {performance} from 'node:perf_hooks';
export const time=()=>performance.timeOrigin+performance.now();
export const round=x=>Math.round(x*100)/100;
export const metrics=values=>{
 if(!values.length)return {count:0};
 const a=values.slice().sort((a,b)=>a-b);
 const at=q=>round(a[Math.max(0,Math.ceil(q*a.length)-1)]);
 return {count:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
};
export function meter(){
 const store=new AsyncLocalStorage(),prior=DatabaseSync.prototype.prepare;
 const changes=new WeakMap();
 function measured(sql,...args){
  const stmt=prior.call(this,sql,...args);
  const bill=store.getStore();
  if(!bill)return stmt;
  let total=changes.get(this);
  if(!total){
   total=prior.call(this,'SELECT total_changes() AS n');
   changes.set(this,total);
  }
  for(const method of ['get','all','run']){
   const fn=stmt[method];
   stmt[method]=function(...values){
    const count=total.get().n;
    const x=fn.apply(this,values);
    bill.queries++;
    bill.read+=method==='all'?x.length:method==='get'?Number(!!x):0;
    bill.written+=total.get().n-count;
    return x;
   };
  }
  return stmt;
 }
 DatabaseSync.prototype.prepare=measured;
 const rows=[];
 return {
  rows,
  async measure(session,request,fetch,phase='initial'){
   const start=time(),body=await request.clone().text();
   const row={session,phase,start,queries:0,read:0,written:0,up:Buffer.byteLength(body)};
   const response=await store.run(row,()=>fetch(request));
   row.down=(await response.clone().arrayBuffer()).byteLength;
   row.status=response.status;
   row.elapsed=time()-start;
   row.leave=JSON.parse(body).leave===true;
   rows.push(row);
   return response;
  },
  close(){if(DatabaseSync.prototype.prepare===measured)DatabaseSync.prototype.prepare=prior;store.disable()}
 };
}
export function summarize(rows){
 const sum=k=>rows.reduce((a,b)=>a+b[k],0);
 const by=key=>[...new Set(rows.map(r=>r[key]))];
 return {requests:rows.length,statuses:by('status'),httpBodyIn:sum('up'),httpBodyOut:sum('down'),
  queries:sum('queries'),rowsReturned:sum('read'),rowsChanged:sum('written'),
  handlerMs:metrics(rows.map(r=>r.elapsed)),leaves:rows.filter(r=>r.leave).length};
}
