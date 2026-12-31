// Integrator application to current source + live gateway; no side effects here.
export function attachFormalClinicModel(source){
 if(typeof source!=='string'||source.includes('performFormalClinicCare'))throw Error('unexpected or already attached model');
 let s=source;const once=(a,b)=>{if(s.split(a).length!==2)throw Error('clinic model anchor mismatch '+a.slice(0,90));s=s.replace(a,()=>b)};
 once("import {attendance,finishShift} from './attendance.mjs';",
 "import {attendance,finishShift,atWork} from './attendance.mjs';\nimport {performFormalClinicCare,viewFormalClinicReceipts} from './world63-formal-clinic.mjs';");
 once("  const studying=a.type==='study';\n  check(validFirm(f)&&f.sector===(studying?5:4)&&f.stock>0);",
 "  const studying=a.type==='study';\n  if(!studying&&formalWorld63===true){\n   const care=performFormalClinicCare(s,id,a.firm,a.request,{recover,serverSpot:spot,atHospital:atWork});\n   check(care.ok,({'hospital-presence-required':'请先实际到达医院并进入医疗建筑。','formal-identity-unavailable':'当前角色身份尚未核验。','hospital-unavailable':'医院未营业。','invalid-state-or-stock':'医院库存不足或角色状态异常。','care-not-needed':'当前无需护理。','request-conflict':'请求编号已被使用。'})[care.reason]||'护理暂不可用。');\n   delta=care.delta;message=care.message;break;\n  }\n  check(validFirm(f)&&f.sector===(studying?5:4)&&f.stock>0);");
 once('const {leasedHomeBuild,privatePaidShifts,serverDrive,vitals,','const {formalClinicReceipts,leasedHomeBuild,privatePaidShifts,serverDrive,vitals,');
 once(' visible.sceneCondition=sceneCondition(person,worldMs,true);',' if(Array.isArray(formalClinicReceipts))visible.formalClinicReceipts=viewFormalClinicReceipts(person);\n visible.sceneCondition=sceneCondition(person,worldMs,true);');
 return s;
}
// Current official packed gateway already queries fresh same-actor pedestrian
// presence for other lawful actions. Add clinic to that exact list. This is
// an observed room admission, not proof of the entire route or true position.
// Never read a location from the user's clinic command payload.
export function attachPackedClinicPresence(source){
 const a='["metro2","traffic","association","produce","farmTrial","works","stall","school","enterprise","develop","flight","social","daylife","leisure","outing","legal","lesson","counter","setDown","pickUp","throwObject"].includes(n.type)';
 const b='["clinic","metro2","traffic","association","produce","farmTrial","works","stall","school","enterprise","develop","flight","social","daylife","leisure","outing","legal","lesson","counter","setDown","pickUp","throwObject"].includes(n.type)';
 if(typeof source!=='string'||source.split(a).length!==2||source.includes(b))throw Error('official fresh presence gateway anchor mismatch');
 return source.replace(a,()=>b);
}
