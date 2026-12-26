// Source adapter for the release integrator. Pure transforms; no writes,
// credentials, bundled artifacts, active flags, D1 or deployment commands.
export const campusAssetPath='/city2d-academic-campus-live-panel.js';
export const campusAssetSource=new URL('../development/society/world63-academic-campus-live-panel.mjs',import.meta.url);
export const campusBodyMarker='data-world63-pop-campus-team="1"';
// Mount once per admitted, open dialog. The ordinary view can detach and
// reattach the same DOM node while a request is still pending.
export const campusHostHook=`
 const campusTeamRequested=world63OwnerPlay&&document.body?.dataset?.world63PopCampusTeam==='1'&&
  popPilotQuery.getAll('pop-campus-team').length===1&&popPilotQuery.get('pop-campus-team')==='1'&&
  ![...popPilotQuery.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-campus-team');
 let campusTeamTarget=null,campusTeamPanel=null,campusTeamLoading=null;
 function clearCampusTeam(){
  campusTeamPanel?.remove();campusTeamTarget?.remove();campusTeamPanel=campusTeamTarget=campusTeamLoading=null;
 }
 if(campusTeamRequested)dialog.addEventListener('close',clearCampusTeam);
 function appendCampusTeam(host){
  if(!campusTeamRequested)return;
  if(sessionRejected||!dialog.open){clearCampusTeam();return}
  const target=campusTeamTarget??=document.createElement('div');
  if(target.parentNode!==host)host.append(target);
  if(campusTeamPanel||campusTeamLoading)return;
  const current=()=>target===campusTeamTarget&&!sessionRejected&&dialog.open;
  target.textContent='正在加载六校区教学试点…';
  const pending=import('./city2d-academic-campus-live-panel.js?v=xl32-campus-pilot-v1');campusTeamLoading=pending;
  pending.then(m=>{
   if(!current()||!target.isConnected)return;
   target.replaceChildren();campusTeamPanel=m.mountCampusTeamPanel(target,{admitted:true,isActive:current});
  }).catch(()=>{
   if(!current()||!target.isConnected)return;
   target.textContent='六校区教学试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(current()&&target.parentNode)appendCampusTeam(target.parentNode)};target.append(b);
  }).finally(()=>{if(campusTeamLoading===pending)campusTeamLoading=null});
 }
`;
export function integrateCampusHost(s){
 if(typeof s!=='string'||s.includes('appendCampusTeam('))throw Error('unexpected or previously patched host');
 const insert=(a,b)=>{
  if(s.split(a).length!==2)throw Error('health host requires exact source anchor');
  s=s.replace(a,()=>b);
 };
 const close=" dialog.addEventListener('close',()=>{occupationOpenKey=null});";
 insert(close,campusHostHook+close);
 const row='    appendOccupationMarketPilot(box);';
 insert(row,row+'\n    appendCampusTeam(box);');
 return s;
}
