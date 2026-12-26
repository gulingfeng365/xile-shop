// Source adapter for the release integrator. Pure transforms; no writes,
// credentials, bundled artifacts, active flags, D1 or deployment commands.
export const academicAssetPath='/city2d-academic-service-panel.js';
export const academicAssetSource=new URL('../development/society/world63-academic-service-panel.mjs',import.meta.url);
export const academicBodyMarker='data-world63-pop-academic-team="1"';
// Mount once per admitted, open dialog. The ordinary view can detach and
// reattach the same DOM node while a request is still pending.
export const academicHostHook=`
 const academicTeamRequested=world63OwnerPlay&&document.body?.dataset?.world63PopAcademicTeam==='1'&&
  popPilotQuery.getAll('pop-academic-team').length===1&&popPilotQuery.get('pop-academic-team')==='1'&&
  ![...popPilotQuery.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-academic-team');
 let academicTeamTarget=null,academicTeamPanel=null,academicTeamLoading=null;
 function clearAcademicTeam(){
  academicTeamPanel?.remove();academicTeamTarget?.remove();academicTeamPanel=academicTeamTarget=academicTeamLoading=null;
 }
 if(academicTeamRequested)dialog.addEventListener('close',clearAcademicTeam);
 function appendAcademicTeam(host){
  if(!academicTeamRequested)return;
  if(sessionRejected||!dialog.open){clearAcademicTeam();return}
  const target=academicTeamTarget??=document.createElement('div');
  if(target.parentNode!==host)host.append(target);
  if(academicTeamPanel||academicTeamLoading)return;
  const current=()=>target===academicTeamTarget&&!sessionRejected&&dialog.open;
  target.textContent='正在加载教学试点…';
  const pending=import('./city2d-academic-service-panel.js?v=xl32-academic-v1');academicTeamLoading=pending;
  pending.then(m=>{
   if(!current()||!target.isConnected)return;
   target.replaceChildren();academicTeamPanel=m.mountAcademicService(target,{admitted:true,isActive:current});
  }).catch(()=>{
   if(!current()||!target.isConnected)return;
   target.textContent='教学试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(current()&&target.parentNode)appendAcademicTeam(target.parentNode)};target.append(b);
  }).finally(()=>{if(academicTeamLoading===pending)academicTeamLoading=null});
 }
`;
export function integrateAcademicHost(s){
 if(typeof s!=='string'||s.includes('appendAcademicTeam('))throw Error('unexpected or previously patched host');
 const insert=(a,b)=>{
  if(s.split(a).length!==2)throw Error('academic host requires exact source anchor');
  s=s.replace(a,()=>b);
 };
 const close=" dialog.addEventListener('close',()=>{occupationOpenKey=null});";
 insert(close,academicHostHook+close);
 const row='    appendOccupationMarketPilot(box);';
 insert(row,row+'\n    appendAcademicTeam(box);');
 return s;
}
