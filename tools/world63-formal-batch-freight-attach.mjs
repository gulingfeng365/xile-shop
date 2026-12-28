// Pure source integration after #651 + #663; no production action.
export function attachFormalBatchFreight(source){
 if(typeof source!=='string'||!source.includes('prepareFormalLot')||source.includes('offerFormalBatchFreight'))throw Error('formal manufacturing lots prerequisite');
 let s=source;const once=(a,b)=>{if(s.split(a).length!==2)throw Error('formal batch freight anchor '+a.slice(0,90));s=s.replace(a,()=>b)};
 once("import {settleHome} from './home-market.mjs';","import {offerFormalBatchFreight,chooseFormalBatchFreight,dispatchFormalBatchFreight,markFormalBatchArrival,markFormalBatchMaterialConsumed,viewFormalBatchFreight} from './world63-formal-batch-freight.mjs';\nimport {settleHome} from './home-market.mjs';");
 once('function freight(s,f){','function freight(s,f,formalBatch=false){');
 once('   f.material=(f.material||0)+1;f.received=(f.received||0)+1;\n   delete f.freight','   const priorMaterial=f.material||0,priorReceived=f.received||0;\n   f.material=priorMaterial+1;f.received=priorReceived+1;\n   if(formalBatch&&order.formalBatch)markFormalBatchArrival(s,s.firms.indexOf(f),order,priorMaterial,priorReceived);\n   delete f.freight');
 once(' const source=s.firms[f.contract];\n if(!validFirm(f)||!validFirm(source)||source.city===f.city||!source.stock||',' const source=s.firms[f.contract],offered=formalBatch?chooseFormalBatchFreight(s,s.firms.indexOf(f)):null;\n if(!validFirm(f)||!validFirm(source)||source.city===f.city||(!source.stock&&!offered)||');
 once(' transfer(f,source,30);transfer(f,truck,3);\n source.stock--;source.orders++;\n f.freight={carrier,source:f.contract,due:s.tick+1,delayed:false}',' const canonicalDispatch=()=>{transfer(f,source,30);transfer(f,truck,3);source.stock--;source.orders++;f.freight={carrier,source:f.contract,due:s.tick+1,delayed:false}};\n if(offered&&dispatchFormalBatchFreight(s,offered,carrier,canonicalDispatch).ok)return;\n if(!source.stock)return;canonicalDispatch()');
 once(' for(const f of s.firms)freight(s,f);',' for(const f of s.firms)freight(s,f,formalMfgContext?.formalWorld63===true);');
 once('function produce(s,f,source){','function produce(s,f,source,formalBatch=false){');
 once(' if(source.delivered)f.material--;',' if(source.delivered){const prior=f.material;f.material--;if(formalBatch&&Array.isArray(f.formalReceivedBatches))markFormalBatchMaterialConsumed(s,s.firms.indexOf(f),prior)}');
 once('  else produce(s,f,source);','  else produce(s,f,source,formalMfgContext?.formalWorld63===true);');
 once('  produce(s,current,source);','  produce(s,current,source,formalWorld63===true);');
 once('  produce(s,f,current);w.delivered=true;','  produce(s,f,current,formalWorld63===true);w.delivered=true;');
 once(" case 'duty':{\n  if(formalWorld63===true&&a.op==='manufacturing-inspect')"," case 'duty':{\n  if(formalWorld63===true&&['manufacturing-freight-offer','manufacturing-freight-cancel'].includes(a.op)){const freight=offerFormalBatchFreight(s,id,p.firm,a.buyerFirm,a.lotId,a.request,{spot,atWork,cancel:a.op==='manufacturing-freight-cancel'});check(freight.ok,'需实际到岗、已检保留量及现有跨城供货合同原权限');message=freight.message;break;}\n  if(formalWorld63===true&&a.op==='manufacturing-inspect')");
 once('manufacturingEvidence,formalManufacturingLots,','manufacturingEvidence,formalManufacturingLots,formalReceivedBatches,');
 once('loanTool:!!loanTool,dispatchReceipts:ownerDispatches','...([6,7].includes(f.sector)?{formalBatchFreight:viewFormalBatchFreight(s.firms[i])}:{}),loanTool:!!loanTool,dispatchReceipts:ownerDispatches');
 return s;
}
export function attachFormalBatchFreightUI(source){
 const a="       if([2,4].includes(me.role)&&lot.status==='passed')action(box,'已检剩余产物入普通库存','duty',{op:'manufacturing-release',lotId:lot.id});",b="\n       const offered=employer.formalBatchFreight?.offers?.find(x=>x.lotId===lot.id);\n       if([2,4].includes(me.role)&&lot.status==='passed'){\n        if(offered)action(box,'撤销跨城批次指定','duty',{op:'manufacturing-freight-cancel',lotId:lot.id});\n        else firms.forEach((buyer,i)=>{\n         if(buyer.open&&!buyer.sealed&&buyer.city!==employer.city&&buyer.sector===6&&buyer.contract===me.firm)\n          action(box,'指定现有跨城合同 · '+buyer.name,'duty',{op:'manufacturing-freight-offer',lotId:lot.id,buyerFirm:i});\n        });\n       }\n       for(const transfer of employer.formalBatchFreight?.supplied?.filter(x=>x.lotId===lot.id)||[])\n        el(box,'p','跨城货运 '+transfer.status+' · 1份 · 尚无实体车辆路线验收');";
 if(typeof source!=='string'||source.split(a).length!==2||source.includes('指定现有跨城合同'))throw Error('exact formal freight UI anchor mismatch');
 return source.replace(a,()=>a+b);
}
