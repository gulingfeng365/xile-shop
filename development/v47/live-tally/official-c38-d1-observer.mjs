// Per-invocation D1 result metadata only. No query text, arguments, voter
// records, secrets, wall-clock CPU estimate or account-wide usage assertion.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
export function createC38D1Observer({statements=192,reads=1_000_000,writes=1_000}={}){
 if(![statements,reads,writes].every(n=>nat(n)&&n>0))throw Error('c38-bounds');
 let count=0,rows=0,changed=0,confirmed=0,failed=false;
 const databases=new WeakMap();
 const invalid=()=>{failed=true;throw Error('c38-d1-meter');};
 const enter=n=>{if(failed||n<=0||(count+=n)>statements)invalid();};
 function receive(r){
  if(failed||r?.success!==true||!nat(r.meta?.rows_read)||!nat(r.meta?.rows_written))invalid();
  rows+=r.meta.rows_read;changed+=r.meta.rows_written;confirmed++;
  if(rows>reads||changed>writes)invalid();
  return r;
 }
 async function call(proceed,n=1){
  enter(n);
  try{
   const answer=await proceed();
   if(!Array.isArray(answer))return receive(answer);
   if(answer.length!==n)invalid();
   return answer.map(receive);
  }catch{invalid();}
 }
 function wrap(db){
  if(!db||typeof db.prepare!=='function'||typeof db.batch!=='function')invalid();
  if(databases.has(db))return databases.get(db);
  const native=new WeakMap();
  function stmt(s){
   const handle=Object.freeze({
    bind(...args){return stmt(s.bind(...args));},
    all(){return call(()=>s.all());},
    run(){return call(()=>s.run());},
    // D1 first() discards metadata. Private use here is limited to the
    // bounded/unique internal SQL statements of this audited pipeline.
    async first(column){
     const r=await call(()=>s.all());
     if(!Array.isArray(r.results))invalid();
     if(!r.results.length)return null;
     const row=r.results[0];
     if(column===undefined)return row;
     if(typeof column!=='string'||!Object.hasOwn(row,column))invalid();
     return row[column];
    }
   });
   native.set(handle,s);return handle;
  }
  const handle=Object.freeze({
   prepare(sql){return stmt(db.prepare(sql));},
   batch(items){
    if(!Array.isArray(items)||items.some(i=>!native.has(i)))invalid();
    return call(()=>db.batch(items.map(i=>native.get(i))),items.length);
   },
   ...(typeof db.withSession==='function'?{withSession(mode){
    if(mode!=='first-primary')invalid();
    return wrap(db.withSession(mode));
   }}:{})
  });
  databases.set(db,handle);return handle;
 }
 function report(){
  if(failed||confirmed!==count||count===0)invalid();
  return Object.freeze({statements:confirmed,rows_read:rows,rows_written:changed});
 }
 return Object.freeze({wrap,report});
}
