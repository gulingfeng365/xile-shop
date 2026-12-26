// The browser never decides who owns an item. This makes a server GET wait
// for the shared request slot instead of silently dropping an equipment refresh.
export function createOwnerEquipmentRead({ready,read}){
 let pending=null,running=null;
 function pump(){
  if(!pending||running||!ready())return false;
  const job=running=pending;pending=null;
  const finish=result=>{running=null;job.resolve(result);pump()};
  let work;
  try{work=read()}catch{finish(null);return true}
  Promise.resolve(work).then(finish,()=>finish(null));
  return true
 }
 function request(epoch){
  // 新前台不能复用旧页面已经发出的请求。尚在队列中的读取仍只需发送一次。
  if(pending&&pending.epoch===epoch)return pending.promise;
  if(running&&running.epoch===epoch)return running.promise;
  // 旧前台尚未发出的等待者不能得到新角色的响应。
  if(pending)pending.resolve(null);
  let resolve;
  const promise=new Promise(r=>{resolve=r});
  pending={promise,resolve,epoch};
  pump();
  return promise;
 }
 return {request,pump};
}

// Store only a per-tab preference bound to an opaque character scope.
// Losing a lease disables effects; only a new authorized response can
// re-enable the preference. An authoritative denial deletes the preference.
const validCharacter=me=>!!me&&typeof me==='object'&&!Array.isArray(me)&&!me.incident&&!me.suspended;
const lifeOf=me=>me?.generation===undefined?1:me.generation;
const ownerWalkPreference='xile.world63.super-walk.intent.v1';
export function createOwnerEquipmentLease({now,hidden,leaseMs=45000,storage=()=>null}){
 let epoch=0,scope=null,generation=null,wanted=false,until=0;
 const record=()=>{try{return storage()?.getItem(ownerWalkPreference)??null}catch{return null}};
 const save=value=>{try{
  const store=storage();
  if(value)store?.setItem(ownerWalkPreference,value);
  else store?.removeItem(ownerWalkPreference)
 }catch{/* Storage blocked: equipment still works for this page. */}};
 const suspend=()=>{epoch++;until=0};
 const revoke=()=>{suspend();scope=null;generation=null;wanted=false;save(null)};
 const valid=()=>!hidden()&&scope!==null&&now()<until;
 return {
  epoch:()=>epoch,readTime:now,suspend,revoke,valid,
  intended:()=>wanted,
  equipped:()=>wanted&&valid(),
  set(value,expected=scope){
   if(expected!==scope)return false;
   if(value===false){wanted=false;save(null);return true}
   if(value!==true||!valid())return false;
   wanted=true;save(scope);return true
  },
  scope:()=>scope,
  identity(me,paused){
   if(paused===true||!validCharacter(me)||scope&&lifeOf(me)!==generation)revoke()
  },
  observe(result,issued,started=now()){
   if(issued!==epoch||hidden())return false;
   const next=result?.visualReturnScope,me=result?.me,life=lifeOf(me);
   if(!validCharacter(me)||!Number.isSafeInteger(life)||life<1||typeof next!=='string'||!/^[a-f0-9]{64}$/.test(next)||
      result.error||result.paused!==false||result.trafficClock?.paused===true||
      !Array.isArray(result.ownerEquipment)||!result.ownerEquipment.includes('super-walk')){
    revoke();return false
   }
   // 以发起读取的时刻计算有效期。后台冻结或慢响应不能凭空延长授权。
   const age=now()-started;
   if(!Number.isFinite(age)||age<0||age>=leaseMs)return false;
   if(next!==scope||life!==generation){
    // The old scope cannot be carried to a different authenticated life.
    wanted=scope===null&&record()===next;
    if(!wanted)save(null)
   }
   scope=next;generation=life;until=started+leaseMs;return true
  }
 };
}

// A visibility renewal for the same in-memory equipped character only. The
// fresh private HTTPS read does not wait for an unrelated social/ledger reply.
// It still grants nothing until the authenticated server positively confirms.
export function createOwnerEquipmentForeground({lease,hidden,read,observed=()=>{}}){
 let pending=null;
 function wake(){
  if(hidden()||!lease.intended()||!lease.scope())return Promise.resolve(false);
  const epoch=lease.epoch(),expected=lease.scope();
  if(pending?.epoch===epoch)return pending.promise;
  const call={epoch},started=lease.readTime();
  call.promise=(async()=>{
   let response;
   try{response=await read()}catch{return false}
   if(hidden()||epoch!==lease.epoch()||expected!==lease.scope())return false;
   if(response?.status===401||response?.status===403){
    lease.revoke();observed(false,response.status);return false
   }
   if(response?.status!==200)return false;
   let result;
   try{result=await response.json()}catch{return false}
   if(hidden()||epoch!==lease.epoch()||expected!==lease.scope())return false;
   if(result?.visualReturnScope!==expected){
    lease.revoke();observed(false,response.status);return false
   }
   const ok=lease.observe(result,epoch,started);
   observed(ok,response.status);
   return ok
  })().finally(()=>{if(pending===call)pending=null});
  pending=call;
  return call.promise
 }
 return {wake};
}
