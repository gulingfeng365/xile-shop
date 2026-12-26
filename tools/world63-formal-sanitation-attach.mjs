// Pure source adapter to apply only after the #655 official clinic bridge.
export function attachFormalSanitationModel(source){
 if(typeof source!=='string'||!source.includes('performFormalClinicCare')||source.includes('operateFormalSanitation'))throw Error('formal clinic prerequisite');
 let s=source;const once=(a,b)=>{if(s.split(a).length!==2)throw Error('exact sanitation anchor '+a.slice(0,80));s=s.replace(a,()=>b)};
 once("import {performFormalClinicCare,viewFormalClinicReceipts} from './world63-formal-clinic.mjs';","import {performFormalClinicCare,viewFormalClinicReceipts} from './world63-formal-clinic.mjs';\nimport {noteFormalHospitalUse,operateFormalSanitation,viewFormalSanitation,ownFormalSanitation} from './world63-formal-sanitation.mjs';");
 once('  if(!studying&&formalWorld63===true){\n   const care=performFormalClinicCare(s,id,a.firm,a.request,{recover,serverSpot:spot,atHospital:atWork});','  if(!studying&&formalWorld63===true){\n   if(["clean-start","clean-finish","clean-cancel"].includes(a.op)){const clean=operateFormalSanitation(s,id,a.firm,a.op,a.request,{spot,atHospital:atWork});check(clean.ok,({"hospital-presence-required":"请先实际进入该医院。","identity-unavailable":"当前角色身份尚未核验。","no-real-cleaning-need":"医院当前没有真实使用产生的清洁需求。","work-claimed":"已有其他人领取。","work-not-complete":"请在同一医院区域实际整理两游戏分钟，并移动至另一处。","energy-insufficient":"体力不足。"})[clean.reason]||"当前无法执行义务清洁。");delta=clean.delta;message=clean.message;break;}\n   const care=performFormalClinicCare(s,id,a.firm,a.request,{recover,serverSpot:spot,atHospital:atWork});');
 once('   delta=care.delta;message=care.message;break;','   noteFormalHospitalUse(f,a.firm,care);\n   delta=care.delta;message=care.message;break;');
 once('const {formalClinicReceipts,leasedHomeBuild,','const {formalSanitationClaim,formalSanitationReceipts,formalClinicReceipts,leasedHomeBuild,');
 once(' visible.sceneCondition=sceneCondition(person,worldMs,true);',' if(Array.isArray(formalSanitationReceipts))visible.formalSanitationReceipts=ownFormalSanitation(person);\n visible.sceneCondition=sceneCondition(person,worldMs,true);');
 once('firms:s.firms.map(({owner,staff,violations,dispatchReceipts,loanTool,','firms:s.firms.map(({owner,staff,violations,dispatchReceipts,loanTool,formalSanitation,');
 once('loanTool:!!loanTool,dispatchReceipts:ownerDispatches','...(f.sector===4?{formalSanitation:viewFormalSanitation(s.firms[i],me,id,i,s.now)}:{}),loanTool:!!loanTool,dispatchReceipts:ownerDispatches');
 return s;
}
export function attachFormalSanitationUI(source){
 const a="   action(row,'医院护理 12','clinic',{firm:city*12+4},(me.energy??70)>60&&!(me.health<100)&&!data.life?.meters?.length);",hook="\n   if(world63OwnerPlay){\n    const sanitation=data.firms[city*12+4]?.formalSanitation;\n    if(sanitation?.formal===true){\n     el(row,'p','医院公共区域义务清洁 · 待整理 '+sanitation.pending+' · 已整理 '+sanitation.completed+'（非保洁员岗位，无工资）');\n     if(sanitation.mine){\n      action(row,'完成义务清洁','clinic',{firm:city*12+4,op:'clean-finish'});\n      action(row,'取消义务清洁','clinic',{firm:city*12+4,op:'clean-cancel'});\n      el(row,'p','请在医院内实际整理两游戏分钟并走到同一房间另一处，完成耗5体力。');\n     }else action(row,'领取义务清洁','clinic',{firm:city*12+4,op:'clean-start'},sanitation.pending<=0||sanitation.claimed||(me.energy??0)<5);\n    }\n   }";
 if(typeof source!=='string'||source.split(a).length!==2||source.includes('领取义务清洁'))throw Error('exact sanitation UI anchor mismatch');
 return source.replace(a,()=>a+hook);
}
