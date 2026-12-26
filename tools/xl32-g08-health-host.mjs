// Source adapter for the release integrator. Pure transforms; no writes,
// credentials, bundled artifacts, active flags, D1 or deployment commands.
export const healthAssetPath='/city2d-health-service-panel.js';
export const healthAssetSource=new URL('../development/society/world63-health-service-panel.mjs',import.meta.url);
export const healthBodyMarker='data-world63-pop-health-team="1"';
// Mount once per admitted, open dialog. The ordinary view can detach and
// reattach the same DOM node while a request is still pending.
export const healthHostHook=`
 const healthTeamRequested=world63OwnerPlay&&document.body?.dataset?.world63PopHealthTeam==='1'&&
  popPilotQuery.getAll('pop-health-team').length===1&&popPilotQuery.get('pop-health-team')==='1'&&
  ![...popPilotQuery.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-health-team');
 let healthTeamTarget=null,healthTeamPanel=null,healthTeamLoading=null;
 function clearHealthTeam(){
  healthTeamPanel?.remove();healthTeamTarget?.remove();healthTeamPanel=healthTeamTarget=healthTeamLoading=null;
 }
 if(healthTeamRequested)dialog.addEventListener('close',clearHealthTeam);
 function appendHealthTeam(host){
  if(!healthTeamRequested)return;
  if(sessionRejected||!dialog.open){clearHealthTeam();return}
  const target=healthTeamTarget??=document.createElement('div');
  if(target.parentNode!==host)host.append(target);
  if(healthTeamPanel||healthTeamLoading)return;
  const current=()=>target===healthTeamTarget&&!sessionRejected&&dialog.open;
  target.textContent='正在加载医院试点…';
  const pending=import('./city2d-health-service-panel.js?v=xl32-health-v1');healthTeamLoading=pending;
  pending.then(m=>{
   if(!current()||!target.isConnected)return;
   target.replaceChildren();healthTeamPanel=m.mountHealthService(target,{admitted:true,isActive:current});
  }).catch(()=>{
   if(!current()||!target.isConnected)return;
   target.textContent='医院试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(current()&&target.parentNode)appendHealthTeam(target.parentNode)};target.append(b);
  }).finally(()=>{if(healthTeamLoading===pending)healthTeamLoading=null});
 }
`;
export function integrateHealthHost(s){
 if(typeof s!=='string'||s.includes('appendHealthTeam('))throw Error('unexpected or previously patched host');
 const insert=(a,b)=>{
  if(s.split(a).length!==2)throw Error('health host requires exact source anchor');
  s=s.replace(a,()=>b);
 };
 const close=" dialog.addEventListener('close',()=>{occupationOpenKey=null});";
 insert(close,healthHostHook+close);
 const row='    appendOccupationMarketPilot(box);';
 insert(row,row+'\n    appendHealthTeam(box);');
 return s;
}
