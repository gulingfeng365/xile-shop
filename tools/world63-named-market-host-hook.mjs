// Exact source hook inserted into city2d-society.js. Keep one protected DOM
// target mounted across body.replaceChildren() during world synchronization.
export const marketHostHook=` const marketPilotRequested=world63OwnerPlay&&document.body?.dataset?.world63PopMarketPilot==='1'&&popPilotQuery.getAll('pop-market-pilot').length===1&&popPilotQuery.get('pop-market-pilot')==='1'&&!['pop-pilot','pop-service-pilot','pop-clinic-pilot','pop-cleaning-pilot','pop-lifecycle-pilot'].some(k=>popPilotQuery.has(k));
 let occupationMarketTarget=null,occupationMarketPanel=null,occupationMarketLoader=null,occupationMarketGeneration=0;
 const marketPanelAdmitted=()=>marketPilotRequested&&!sessionRejected&&dialog.open;
 function appendOccupationMarketPilot(host){
  if(!marketPanelAdmitted()){
   if(sessionRejected&&occupationMarketTarget){
    occupationMarketGeneration++;occupationMarketPanel?.remove();occupationMarketTarget.remove();
    occupationMarketTarget=occupationMarketPanel=occupationMarketLoader=null;
   }
   return;
  }
  if(!occupationMarketTarget){
   occupationMarketTarget=document.createElement('div');
   occupationMarketTarget.dataset.occupationMarketHost='1';
  }
  const target=occupationMarketTarget;
  if(target.parentNode!==host)host.append(target);
  if(occupationMarketPanel||occupationMarketLoader)return;
  target.textContent='正在加载独立劳动市场…';
  const generation=occupationMarketGeneration;
  const loader=import('./city2d-occupation-market-pilot.js?v=world63-pop-market-v2');
  occupationMarketLoader=loader;
  const stillCurrent=()=>generation===occupationMarketGeneration&&target===occupationMarketTarget;
  const showError=()=>{
   if(!stillCurrent()||!marketPanelAdmitted()||!target.isConnected)return;
   target.textContent='独立劳动市场加载失败。';
   const b=document.createElement('button');b.type='button';b.textContent='重新加载劳动市场';
   b.onclick=()=>{if(stillCurrent()&&target.parentNode)appendOccupationMarketPilot(target.parentNode)};
   target.append(b);
  };
  loader.then(m=>{
   if(!stillCurrent()||!marketPanelAdmitted()||!target.isConnected)return;
   target.replaceChildren();
   occupationMarketPanel=m.mountNamedMarketPilot(target,{admitted:true});
   if(!occupationMarketPanel)showError();
  }).catch(showError).finally(()=>{if(occupationMarketLoader===loader)occupationMarketLoader=null});
 }
`;
export function integrateMarketSocietyHook(s){
 const once=(a,b)=>{if(s.split(a).length!==2)throw Error('society anchor '+a);s=s.replace(a,()=>b)};
 once(" dialog.addEventListener('close',()=>{occupationOpenKey=null});",marketHostHook+" dialog.addEventListener('close',()=>{occupationOpenKey=null});");
 once('    appendOccupationServicePilot(box);','    appendOccupationServicePilot(box);\n    appendOccupationMarketPilot(box);');
 return s;
}
