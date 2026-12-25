// Exact patch of the explicit-pilot host only; warn codes are fixed, never raw errors.
export function patchOccupationPilotDiagnostics(source){
 const a="   if(target.isConnected&&dialog.open&&!sessionRejected)void pilot.mount(target)\n  }).catch(()=>{});";
 const b="   if(target.isConnected&&dialog.open&&!sessionRejected)return pilot.mount(target)\n  }).catch(()=>{console.warn('[POP pilot]','module-or-mount','failed')});";
 if(source.split(a).length!==2||source.includes(b))throw Error('pilot diagnostic anchor mismatch');
 let out=source.replace(a,b);
 const host=" function appendOccupationPilot(host){\n  if(!popPilotRequested||sessionRejected)return;";
 const next=" let pilotHostDiagnosticSeen=false;\n function appendOccupationPilot(host){\n  if(!pilotHostDiagnosticSeen&&popPilotQuery.getAll('pop-pilot').length===1&&popPilotQuery.get('pop-pilot')==='1'){\n   pilotHostDiagnosticSeen=true;console.warn('[POP pilot]','host-entry',popPilotRequested&&!sessionRejected?'eligible':'not-eligible');\n  }\n  if(!popPilotRequested||sessionRejected)return;";
 if(out.split(host).length!==2)throw Error('pilot diagnostic host anchor mismatch');
 out=out.replace(host,next);
 const oldKey="import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v2')";
 const newKey="import('./city2d-occupation-pilot.js?v=world63-pop-pilot-v3-diagnostic')";
 if(out.split(oldKey).length!==2||out.includes(newKey))throw Error('pilot diagnostic cache anchor mismatch');
 return out.replace(oldKey,newKey);
}
