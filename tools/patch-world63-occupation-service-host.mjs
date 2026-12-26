// Independent patch recipe. Does not run automatically or publish.
// Pass an exact existing production-transformed host file and a NEW output.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [input,output]=process.argv.slice(2);if(!input||!output||input===output)throw Error('input and different output required');
let source=readFileSync(input,'utf8');const original=source;
const anchor=" dialog.addEventListener('close',()=>{occupationPilotLoader?.then(p=>p.clear()).catch(()=>{})});";
const hook=`
 const servicePilotKind=document.body?.dataset?.world63PopServicePilot;
 const servicePilotFlag=servicePilotKind==='clinic'?'pop-clinic-pilot':servicePilotKind==='cleaning'?'pop-cleaning-pilot':null;
 const servicePilotOther=servicePilotKind==='clinic'?'pop-cleaning-pilot':'pop-clinic-pilot';
 const servicePilotRequested=world63OwnerPlay&&!!servicePilotFlag&&popPilotQuery.getAll(servicePilotFlag).length===1&&popPilotQuery.get(servicePilotFlag)==='1'&&!popPilotQuery.has(servicePilotOther)&&!popPilotQuery.has('pop-pilot')&&!popPilotQuery.has('pop-service-pilot');
 let occupationServicePilotLoader=null;
 function appendOccupationServicePilot(host){
  if(!servicePilotRequested||sessionRejected)return;
  const target=el(host,'div');
  occupationServicePilotLoader??=import('./city2d-occupation-service-pilot.js?v=world63-pop-service-v1')
   .then(m=>m.createOccupationServicePilotPanel({admitted:()=>servicePilotRequested&&!sessionRejected&&dialog.open}))
   .catch(error=>{occupationServicePilotLoader=null;throw error});
  occupationServicePilotLoader.then(p=>{if(target.isConnected&&dialog.open&&!sessionRejected)return p.mount(target)}).catch(()=>{});
 }
 dialog.addEventListener('close',()=>{occupationServicePilotLoader?.then(p=>p.clear()).catch(()=>{})});`;
const anchor2='    appendOccupationPilot(box)\n';
if(source.split(anchor).length!==2||source.split(anchor2).length!==2||source.includes('occupationServicePilotLoader'))throw Error('exact original anchors missing or already patched');
source=source.replace(anchor,anchor+hook).replace(anchor2,'    appendOccupationPilot(box);\n    appendOccupationServicePilot(box);\n');
if(source.replace(anchor+hook,anchor).replace('    appendOccupationPilot(box);\n    appendOccupationServicePilot(box);\n',anchor2)!==original)throw Error('unrelated host bytes changed');
writeFileSync(output,source,{flag:'wx'});
const sha=s=>createHash('sha256').update(s).digest('hex');console.log(JSON.stringify({input:sha(original),output:sha(source),addedBytes:Buffer.byteLength(source)-Buffer.byteLength(original)}));
