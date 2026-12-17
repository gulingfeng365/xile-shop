// The browser never decides who owns an item. This makes a server GET wait
// for the shared request slot instead of silently dropping an equipment refresh.
export function createOwnerEquipmentRead({ready,read}){
 let pending=null,running=false;
 function pump(){
  if(!pending||running||!ready())return false;
  running=true;const job=pending;
  const finish=result=>{running=false;pending=null;job.resolve(result)};
  let work;
  try{work=read()}catch{finish(null);return true}
  Promise.resolve(work).then(finish,()=>finish(null));
  return true
 }
 function request(){
  if(pending)return pending.promise;
  let resolve;
  const promise=new Promise(r=>{resolve=r});
  pending={promise,resolve};
  pump();
  return promise;
 }
 return {request,pump};
}

// Store only a per-tab preference bound to an opaque character scope.
// Losing a lease disables effects; only a new authorized response can
// re-enable the preference. An authoritative denial deletes the preference.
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
  epoch:()=>epoch,suspend,revoke,valid,
  intended:()=>wanted,
  equipped:()=>wanted&&valid(),
  set(value,expected=scope){
   if(value===false){wanted=false;save(null);return true}
   if(!valid()||expected!==scope)return false;
   wanted=true;save(scope);return true
  },
  scope:()=>scope,
  identity(me,paused){
   if(paused===true||!me||me.incident||me.suspended||(scope&&(me.generation??1)!==generation))revoke()
  },
  observe(result,issued){
   if(issued!==epoch||hidden())return false;
   const next=result?.visualReturnScope,me=result?.me,life=me?.generation??1;
   if(!me||!Number.isSafeInteger(life)||life<1||typeof next!=='string'||!/^[a-f0-9]{64}$/.test(next)||
      result.paused!==false||me.incident||me.suspended||!result.ownerEquipment?.includes('super-walk')){
    revoke();return false
   }
   if(next!==scope||life!==generation){
    // The old scope cannot be carried to a different authenticated life.
    wanted=scope===null&&record()===next;
    if(!wanted)save(null)
   }
   scope=next;generation=life;until=now()+leaseMs;return true
  }
 };
}
