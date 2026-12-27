// Integrator-owned pure source transform for the existing formal society model.
// This does not deploy, change DB schema, import a pilot ledger, or modify data.
// The production caller must explicitly pass the trusted formal-world context
// to advance; the existing formalWorld63 flag already guards player act.
export function attachFormalManufacturingModel(source){
 if(typeof source!=='string'||source.includes('captureFormalManufacturing'))throw Error('unexpected or already attached model');
 let s=source;
 const once=(a,b)=>{if(s.split(a).length!==2)throw Error('manufacturing model anchor mismatch: '+a.slice(0,90));s=s.replace(a,()=>b)};
 once("import {settleHome} from './home-market.mjs';",
 "import {captureFormalManufacturing,deriveFormalManufacturingReceipt,appendFormalManufacturingReceipt,publicManufacturingEvidence} from './world63-formal-manufacturing.mjs';\nimport {settleHome} from './home-market.mjs';");
 const helper=`function beginFormalMfg(s,firmIndex,role,actor,source,context={},shipment=false){
  if(s.firms?.[firmIndex]?.sector!==7)return null;
  const sourceMode=shipment?'shipment':source?.delivered===true?'received-material':'local-stock';
  const sourceIndex=sourceMode==='received-material'?null:s.firms.indexOf(source);
  const captureState=context.npcPeriod?{...s,now:s.tick*period}:s;
  const options={firmIndex,role,actor,sourceIndex,sourceMode,identityOf:context.identityOf,attendanceOf:context.attendanceOf};
  const before=captureFormalManufacturing(captureState,options);
  return before&&{before,options,npcPeriod:context.npcPeriod===true};
 }
 function finishFormalMfg(s,record,operationId,pay,kind='production'){
  if(!record)return;
  const after=captureFormalManufacturing(record.npcPeriod?{...s,now:s.tick*period}:s,record.options);
  const receipt=deriveFormalManufacturingReceipt(record.before,after,{operationId,expectedPay:pay,kind});
  if(receipt){const f=s.firms[receipt.firmId];f.manufacturingEvidence=appendFormalManufacturingReceipt(f.manufacturingEvidence,receipt)}
 }`;
 once('function runPeriod(s){',helper+'\nfunction runPeriod(s,formalMfgContext=null){');
 once('  if(f.sector===4&&s.districts[f.city].mealsUntil>s.tick&&s.tick%2===0)f.stock+=2;\n  else produce(s,f,source);\n  f.cash-=job.pay;npc.funds+=job.pay;npc.skill++;',
 '  const mfgRecord=formalMfgContext?.formalWorld63===true?beginFormalMfg(s,i,role,{kind:"npc",index:who+role},source,{...formalMfgContext,npcPeriod:true}):null;\n  if(f.sector===4&&s.districts[f.city].mealsUntil>s.tick&&s.tick%2===0)f.stock+=2;\n  else produce(s,f,source);\n  f.cash-=job.pay;npc.funds+=job.pay;npc.skill++;\n  if(mfgRecord)finishFormalMfg(s,mfgRecord,"npc-prod:"+s.tick+":"+i+":"+(who+role),job.pay);');
 once('export function advance(s,now,observers){','export function advance(s,now,observers,formalMfgContext=null){');
 once('  const residents=runPeriod(s);settleDrivers(s);','  const residents=runPeriod(s,formalMfgContext);settleDrivers(s);');
 once(" case 'duty':\n  check(w&&!w.done&&validFirm(current)&&current.cash>=32+job.pay);\n  produce(s,current,supply(s,current));\n  current.cash-=job.pay;w.escrow=job.pay;w.done=true;p.energy=Math.max(0,p.energy-10);message=job.duty+'完成，产出两份'+industry.product;break;",
 " case 'duty':{\n  check(w&&!w.done&&validFirm(current)&&current.cash>=32+job.pay);\n  const source=supply(s,current), mfgRecord=formalWorld63===true?beginFormalMfg(s,p.firm,p.role,{kind:'player',id},source):null;\n  produce(s,current,source);\n  current.cash-=job.pay;w.escrow=job.pay;w.done=true;p.energy=Math.max(0,p.energy-10);\n  if(mfgRecord)finishFormalMfg(s,mfgRecord,'player-prod:'+p.firm+':'+id+':'+w.last+':'+s.now,job.pay);\n  message=job.duty+'完成，产出两份'+industry.product;break;}");
 once('  const before={sourceCash:current.cash,sourceStock:current.stock,buyerCash:f.cash,buyerStock:f.stock};',
 '  const mfgRecord=formalWorld63===true?beginFormalMfg(s,p.firm,p.role,{kind:"player",id},f,{},true):null;\n  const before={sourceCash:current.cash,sourceStock:current.stock,buyerCash:f.cash,buyerStock:f.stock};');
 once('  produce(s,f,current);w.delivered=true;','  produce(s,f,current);w.delivered=true;\n  if(mfgRecord)finishFormalMfg(s,mfgRecord,"player-ship:"+p.firm+":"+id+":"+w.last+":"+s.now,0,"shipment");');
 once('firms:s.firms.map(({owner,staff,violations,dispatchReceipts,loanTool,','firms:s.firms.map(({owner,staff,violations,dispatchReceipts,loanTool,manufacturingEvidence,');
 once('loanTool:!!loanTool,dispatchReceipts:ownerDispatches','...(f.sector===7&&Array.isArray(manufacturingEvidence)?{manufacturingEvidence:publicManufacturingEvidence(manufacturingEvidence)}:{}),loanTool:!!loanTool,dispatchReceipts:ownerDispatches');
 return s;
}
