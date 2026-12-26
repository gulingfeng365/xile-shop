// Pure source hook for the release owner. Does not write shared assets.
export const householdAssetPath='/city2d-household-pilot.js';
export const householdBodyMarker='data-world63-pop-household-pilot="1"';
function hook(){
 const householdRequested=world63OwnerPlay&&document.body?.dataset.world63PopHouseholdPilot==='1'&&
  popPilotQuery.size===1&&popPilotQuery.get('pop-household-pilot')==='1';
 let householdTarget=null,householdPanel=null,householdLoader=null;
 function removeHouseholdPilot(){
  householdPanel?.remove();householdTarget?.remove();
  householdTarget=householdPanel=householdLoader=null;
 }
 if(householdRequested)dialog.addEventListener('close',removeHouseholdPilot);
 function appendHouseholdPilot(host){
  if(!householdRequested)return;
  if(sessionRejected||!dialog.open){removeHouseholdPilot();return}
  const target=householdTarget??=document.createElement('div');
  if(target.parentNode!==host)host.append(target);
  if(householdPanel||householdLoader)return;
  const live=()=>target===householdTarget&&!sessionRejected&&dialog.open&&target.isConnected;
  target.textContent='正在加载家庭试点…';
  const pending=householdLoader=import('./city2d-household-pilot.js?v=xl32-household-v1');
  pending.then(m=>{
   if(!live())return;
   target.replaceChildren();
   householdPanel=m.mountHouseholdPilot(target,{admitted:true,isActive:live});
   if(!householdPanel)throw Error('unavailable');
  }).catch(()=>{
   if(!live())return;
   target.textContent='家庭试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(live())appendHouseholdPilot(target.parentNode)};target.append(b);
  }).finally(()=>{if(householdLoader===pending)householdLoader=null});
 }
}
export const householdHook=hook.toString().slice(hook.toString().indexOf('{')+1,hook.toString().lastIndexOf('}'));
export function integrateHouseholdHost(source){
 if(source.includes('appendHouseholdPilot'))throw Error('household already installed');
 for(const [anchor,insert,before] of [
  [" dialog.addEventListener('close',()=>{occupationOpenKey=null});",householdHook,true],
  ['    appendOccupationMarketPilot(box);','\n    appendHouseholdPilot(box);',false]]){
  if(source.split(anchor).length!==2)throw Error('household host anchor changed');
  source=source.replace(anchor,()=>before?insert+anchor:anchor+insert);
 }
 return source;
}
