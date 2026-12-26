// Source adapter for the release integrator. Pure transforms; no writes,
// credentials, bundled artifacts, active flags, D1 or deployment commands.
export const communityAssetPath='/city2d-health-community-panel.js';
export const communityAssetSource=new URL('../development/society/world63-health-community-panel.mjs',import.meta.url);
export const communityBodyMarker='data-world63-pop-community-team="1"';
// Mount once per admitted, open dialog. The ordinary view can detach and
// reattach the same DOM node while a request is still pending.
export const communityHostHook=`
 const communityTeamRequested=world63OwnerPlay&&document.body?.dataset?.world63PopCommunityTeam==='1'&&
  popPilotQuery.getAll('pop-community-team').length===1&&popPilotQuery.get('pop-community-team')==='1'&&
  ![...popPilotQuery.keys()].some(k=>k.startsWith('pop-')&&k!=='pop-community-team');
 let communityTeamTarget=null,communityTeamPanel=null,communityTeamLoading=null;
 function clearCommunityTeam(){
  communityTeamPanel?.remove();communityTeamTarget?.remove();communityTeamPanel=communityTeamTarget=communityTeamLoading=null;
 }
 if(communityTeamRequested)dialog.addEventListener('close',clearCommunityTeam);
 function appendCommunityTeam(host){
  if(!communityTeamRequested)return;
  if(sessionRejected||!dialog.open){clearCommunityTeam();return}
  const target=communityTeamTarget??=document.createElement('div');
  if(target.parentNode!==host)host.append(target);
  if(communityTeamPanel||communityTeamLoading)return;
  const current=()=>target===communityTeamTarget&&!sessionRejected&&dialog.open;
  target.textContent='正在加载社区导诊试点…';
  const pending=import('./city2d-health-community-panel.js?v=xl32-community-pilot-v1');communityTeamLoading=pending;
  pending.then(m=>{
   if(!current()||!target.isConnected)return;
   target.replaceChildren();communityTeamPanel=m.mountCommunityService(target,{admitted:true,isActive:current});
  }).catch(()=>{
   if(!current()||!target.isConnected)return;
   target.textContent='社区导诊试点暂不可用。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载';
   b.onclick=()=>{if(current()&&target.parentNode)appendCommunityTeam(target.parentNode)};target.append(b);
  }).finally(()=>{if(communityTeamLoading===pending)communityTeamLoading=null});
 }
`;
export function integrateCommunityHost(s){
 if(typeof s!=='string'||s.includes('appendCommunityTeam('))throw Error('unexpected or previously patched host');
 const insert=(a,b)=>{
  if(s.split(a).length!==2)throw Error('health host requires exact source anchor');
  s=s.replace(a,()=>b);
 };
 const close=" dialog.addEventListener('close',()=>{occupationOpenKey=null});";
 insert(close,communityHostHook+close);
 const row='    appendOccupationMarketPilot(box);';
 insert(row,row+'\n    appendCommunityTeam(box);');
 return s;
}
