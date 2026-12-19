// Optional isolated game resource. It owns only its own status slot, never
// the native map's #world63LakeAssist listener, navigation or character pose.
export const isolatedLakeNativeGameResourcePolicy=Object.freeze({mode:'isolated-lake-game-resource'});
const off=Object.freeze({mode:'off',visible:false,maySettle:false});
const available=Object.freeze({mode:'native-observed',visible:true,text:'新场景已核对。',maySettle:false});
const pending=Object.freeze({mode:'native-pending',visible:true,text:'正在核对游戏内当前脚点。',maySettle:false});
const fallback=Object.freeze({mode:'original-shore-control',visible:true,
 text:'暂不能核对当前脚点。原回岸操作不受影响。',maySettle:false});
const key=x=>typeof x==='string'&&/^[A-Za-z0-9:._-]{1,96}$/.test(x);
export function isolatedLakeNativeGameResource({policy,enabled=false,env,owner,native,paint}={}){
 const on=policy===isolatedLakeNativeGameResourcePolicy&&enabled===true&&env?.SOCIETY==='sandbox'&&
  env.WORLD63_LAKE_NATIVE_ACTION==='isolated-v1'&&env.WORLD63_DUAL_PHASE==='isolated-v1'&&
  env.WORLD63_LAKE_DURABLE==='isolated-v1'&&!!owner&&typeof owner==='object'&&typeof paint==='function'&&
  [native?.restore,native?.commit,native?.observePostActionScene,native?.readPostActionScene].every(v=>typeof v==='function');
 let active=null,published=false,busy=false;
 const show=result=>{paint(result);return result};
 async function run(caller,ticket){
  if(!on||caller!==owner||busy)return off;
  busy=true;active=null;published=false;
  try{
   const moved=await native.commit(owner,ticket);
   if(moved?.ok!==true||!key(moved.commitId))return show(fallback);
   active=moved.commitId;
   // A movement commit is not a current scene or an arrival.
   show(pending);
   return Object.freeze({...pending,commitId:moved.commitId});
  }catch{return show(fallback)}finally{busy=false}
 }
 async function restore(caller){
  if(!on||caller!==owner||busy)return off;
  busy=true;active=null;published=false;
  try{
   const rebound=await native.restore(owner);
   return show(rebound?.ok===true?pending:fallback);
  }catch{return show(fallback)}finally{busy=false}
 }
 async function sceneCommitted(caller,commitId){
  if(!on||caller!==owner||busy)return off;
  if(!active||commitId!==active)return off;
  busy=true;
  try{
   if(!published){
    const attested=await native.observePostActionScene(owner,active);
    if(attested?.ok!==true||attested.commitId!==active)return show(fallback);
    published=true;
   }
   const proof=await native.readPostActionScene(owner,active);
   return show(proof?.source==='isolated-world63-post-action-scene-v1'&&proof.committed===true&&
    proof.commitId===active?available:fallback);
  }catch{return show(fallback)}finally{busy=false}
 }
 return Object.freeze({restore,run,sceneCommitted});
}
