// The authenticated map supplies #1007's renderFamilyDrive and a local
// consumer for the driver's own verified position. No storage, timer,
// automatic departure, grant, replay or new HTTP coordinates.
const path='/api/world/world63/society/family-vehicles/use';
const windows=new WeakMap();
export async function requestFamilyUse(actionRef,signal){
 const headers={'X-Xile-Map-Mode':'national-63'};
 if(actionRef)headers['Content-Type']='application/json';
 const r=await fetch(path,{method:actionRef?'POST':'GET',headers,mode:'same-origin',credentials:'same-origin',
  cache:'no-store',redirect:'error',signal,body:actionRef?JSON.stringify({actionRef}):undefined});
 if(!r.ok)throw Error('当前用车状态须重新核验');
 return r.json();
}
export async function mountFamilyHandoff(root,{renderFamilyDrive,onRecovery,road}={}){
 if(!root?.ownerDocument||typeof renderFamilyDrive!=='function')return null;
 windows.get(root)?.dispose();
 const signal=new AbortController();
 let view=null,busy=false,moving=false,revision=0;
 const active=()=>!signal.signal.aborted;
 const read=actionRef=>{
  if(!active())throw Error('页面已关闭');
  // An already-submitted seat or stop operation still needs its receipt
  // when the user closes this disposable panel.
  return requestFamilyUse(actionRef,road&&actionRef?undefined:signal.signal);
 };
 const card=()=>({phase:view.phase,footing:road?view.footing:undefined,
  actions:moving?[]:Object.keys(view.actions).filter(op=>op!=='preparePickup'||!road||view.footing!==null)});
 function render(){
  const snapshot=view;
  renderFamilyDrive(root,card(),async op=>{
   if(!active()||snapshot!==view||busy||moving)throw Error('请重新核对');
   await submit(op);
   return view?card():{phase:'unavailable',actions:[]};
  },view.labels??{});
 }
 async function refresh(){
  if(!active())return false;
  const step=++revision;
  try{
   const next=await read();
   if(!active()||step!==revision)return false;
   view=next;moving=false;
   road?.show(next);
   render();
   onRecovery?.({drive:next.drive,walk:next.walk});
   return true;
  }catch{
   if(active()&&step===revision){
    view=null;moving=false;root.textContent='家庭用车待核验，请重新打开。';
    onRecovery?.({drive:null,walk:null});
   }
   return false;
  }
 }
 async function submit(op,stopped=false){
  if(!active()||busy||!view?.actions[op])return false;
  busy=true;
  const step=revision,action=view.actions[op];
  try{
   const result=road?await road.submit(op,view,read):await read(action);
   if(!active()||step!==revision||!result.ok)return false;
   if(op==='sample'&&!stopped&&result.next){
    view.actions.sample=result.next;
    // A movement invalidates any visible stop token. Read the current
    // action list at rest; never repost an old parking confirmation.
    if(!moving){moving=true;render()}
    return true;
   }
   return await refresh();
  }catch{
   // The original operation might already have committed. Re-read its
   // state once, never repeat consent for the user after connection loss.
   if(active()&&step===revision&&await refresh()&&(view?.actions[op]===action||op==='park'&&view?.phase==='driving')){
    const status=root.querySelector('[role=status]');
    if(status)status.textContent='操作未确认，请在原处核对。';
   }
   return false;
  }finally{busy=false}
 }
 const api={
  refresh,
  afterPresence:stopped=>submit('sample',stopped===true),
  walk:op=>['hold','advance','handoff'].includes(op)?submit(op):Promise.resolve(false),
  dispose(){
   if(!active())return;
   signal.abort();view=null;revision++;
   windows.delete(root);root.replaceChildren();
   onRecovery?.({drive:null,walk:null});
  }
 };
 windows.set(root,api);
 root.textContent='正在核验家庭用车…';
 await refresh();
 return api;
}

// Detach synchronously, even during the first authenticated read.
export function unmountFamilyHandoff(root){
 windows.get(root)?.dispose();
}
