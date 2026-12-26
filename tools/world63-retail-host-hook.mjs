// Independent source hook; preserve mounted panel and inflight requests under
// ordinary city-life DOM replacement. Never load for an unadmitted page.
export const retailHostHook=` const retailPilotRequested=world63OwnerPlay&&document.body?.dataset?.world63PopRetailPilot==='1'&&popPilotQuery.getAll('pop-retail-pilot').length===1&&popPilotQuery.get('pop-retail-pilot')==='1'&&!['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot','pop-market-pilot'].some(k=>popPilotQuery.has(k));
 let retailTarget=null,retailPanel=null,retailLoader=null,retailGeneration=0;
 const retailPanelAdmitted=()=>retailPilotRequested&&!sessionRejected&&dialog.open;
 function appendOccupationRetailPilot(host){
  if(!retailPanelAdmitted()){
   if(sessionRejected&&retailTarget){retailGeneration++;retailPanel?.remove();retailTarget.remove();retailTarget=retailPanel=retailLoader=null}
   return;
  }
  if(!retailTarget){retailTarget=document.createElement('div');retailTarget.dataset.occupationRetailHost='1'}
  const target=retailTarget;if(target.parentNode!==host)host.append(target);
  if(retailPanel||retailLoader)return;target.textContent='正在加载收银员试点…';
  const generation=retailGeneration,loader=import('./city2d-occupation-retail-pilot.js?v=world63-pop-retail-v1');
  retailLoader=loader;
  const current=()=>generation===retailGeneration&&target===retailTarget;
  const error=()=>{if(!current()||!retailPanelAdmitted()||!target.isConnected)return;target.textContent='收银员试点加载失败。';const b=document.createElement('button');b.type='button';b.textContent='重新加载收银试点';b.onclick=()=>{if(current()&&target.parentNode)appendOccupationRetailPilot(target.parentNode)};target.append(b)};
  loader.then(m=>{if(!current()||!retailPanelAdmitted()||!target.isConnected)return;target.replaceChildren();retailPanel=m.mountRetailPilot(target,{admitted:true});if(!retailPanel)error()}).catch(error).finally(()=>{if(retailLoader===loader)retailLoader=null});
 }
`;
export function integrateRetailSocietyHook(s){
 const once=(a,b)=>{if(s.split(a).length!==2)throw Error('society anchor '+a);s=s.replace(a,()=>b)};
 once(" dialog.addEventListener('close',()=>{occupationOpenKey=null});",retailHostHook+" dialog.addEventListener('close',()=>{occupationOpenKey=null});");
 once('    appendOccupationMarketPilot(box);','    appendOccupationMarketPilot(box);\n    appendOccupationRetailPilot(box);');return s;
}
