// Independent exact deployed-asset patch; only the explicitly requested
// owner URL triggers the guarded pilot module. Normal map loads add no GET.
export function patchOccupationPilotSociety(source){
 if(source.includes('const popPilotRequested=')||source.includes('city2d-occupation-pilot.js'))throw Error('POP pilot patch anchor already transformed');
 const once=(a,b,c)=>{if(a.split(b).length!==2)throw Error('POP pilot patch anchor mismatch: '+b);return a.replace(b,()=>c)};
 const oldRoutes=source.match(/^const endpoint=.*$/gm)??[];
 const oldHeaders=source.split('\n').filter(x=>x.includes('X-Xile-Map-Mode'));
 const anchor=' let occupationPacket=null, occupationOpenKey=null, loadOccupation=null;';
 const snippet=`
 const popPilotQuery=new URLSearchParams(location.search);
 const popPilotRequested=world63OwnerPlay&&popPilotQuery.getAll('pop-pilot').length===1&&popPilotQuery.get('pop-pilot')==='1';
 let occupationPilotLoader=null;
 function appendOccupationPilot(host){
  if(!popPilotRequested||sessionRejected)return;
  const target=el(host,'div');
  occupationPilotLoader??=import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v1')
   .then(m=>m.createOccupationPilotPanel({admitted:()=>popPilotRequested&&!sessionRejected&&dialog.open}))
   .catch(error=>{occupationPilotLoader=null;throw error});
  occupationPilotLoader.then(pilot=>{
   if(target.isConnected&&dialog.open&&!sessionRejected)void pilot.mount(target)
  }).catch(()=>{});
 }
 dialog.addEventListener('close',()=>{occupationPilotLoader?.then(p=>p.clear()).catch(()=>{})});`;
 let out=once(source,anchor,anchor+snippet);
 const city='    appendOccupation(box,false,previousOccupationFocus)';
 out=once(out,city,city+';\n    appendOccupationPilot(box)');
 if(JSON.stringify(out.match(/^const endpoint=.*$/gm)??[])!==JSON.stringify(oldRoutes)||
    JSON.stringify(out.split('\n').filter(x=>x.includes('X-Xile-Map-Mode')))!==JSON.stringify(oldHeaders))throw Error('owner route/header changed');
 return out;
}