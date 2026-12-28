// Source-only exact tracked shared-file anchors; does not write files. Integration owner explicitly applies after coordination.
export const modelGitBlob="90a30f4eb18feb8693640254de7fd5a41c474cf2";
export const armoryGitBlob="97d643ef0d029a601047cc05f73b44b60720baf9";
export const modelAnchors=[
  [
    "import {municipalAction,municipalFormalAct} from './world63-municipal-formal.mjs';",
    "import {_xileG10PoliceProjectionV2} from './world63-g10-police-reference-display.mjs';\nimport {municipalAction,municipalFormalAct} from './world63-municipal-formal.mjs';"
  ],
  [
    "function playerView(person,worldMs){",
    "function playerView(person,worldMs,ownerUid){"
  ],
  [
    "me:playerView(me,s.now),bargaining:true",
    "me:playerView(me,s.now,id),bargaining:true"
  ],
  [
    "  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=raw=>{\n    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string')publicUnit.id=raw.id;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.isArray(ownCase.units)?ownCase.units.map(ownUnit).filter(Boolean):[];\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }",
    "  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer')||Object.hasOwn(ownCase,'leadId'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=(raw,slot)=>{\n    const ref=_xileG10PoliceProjectionV2.reference(raw,ownerUid,slot,ownCase.leadId);if(!ref)return null;\n    try{\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string'&&raw.id===ref)publicUnit.id=ref;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n    }catch{return null}\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'leadId')&&!_xileG10PoliceProjectionV2.same(ownCase.leadId,ownerUid,null))delete projectedCase.leadId;\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.from(_xileG10PoliceProjectionV2.list(ownCase.units),(raw,slot)=>ownUnit(raw,slot)).filter(Boolean);\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer,null);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }"
  ]
];
export const armoryAnchors=[
  [
    "import {recordCooperation} from './testimony.mjs';",
    "import {_xileG10PoliceProjectionV2} from './world63-g10-police-reference-display.mjs';\nimport {recordCooperation} from './testimony.mjs';"
  ],
  [
    " for(const p of Object.values(s.people||{})){\n  const c=p.armory?.case;\n  if(!c||inCustody(c))continue;\n  const stars=Math.max(0,Math.min(5,Number(c.level)||0));\n  for(const unit of c.units||[])policeUnits.push({...combatSnapshot(unit),id:unit.id,x:unit.x,y:unit.y,armed:!!unit.armed,room:c.room,siren:true,level:stars,role:unit.role||(stars>=3?'tactical':unit.armed?'armed':'patrol')});\n  if(c.leadOfficer)policeUnits.push({...combatSnapshot(c.leadOfficer),id:c.leadOfficer.id||c.leadId,x:c.leadOfficer.x,y:c.leadOfficer.y,armed:!!c.leadOfficer.armed,room:c.room,siren:true,lead:true,level:stars,role:c.leadOfficer.role||'patrol'});\n  if(c.cruiser)policeUnits.push({id:'cruiser',x:c.cruiser.x,y:c.cruiser.y,cruiser:true,siren:true,room:c.room});\n }",
    " for(const [owner,p] of Object.entries(s.people||{})){\n  const c=p?.armory?.case;\n  if(!c||inCustody(c)||!_xileG10PoliceProjectionV2.room(c.room))continue;\n  const stars=Math.max(0,Math.min(5,Number(c.level)||0));\n  for(const [slot,unit] of _xileG10PoliceProjectionV2.list(c.units).entries()){\n   const projected=_xileG10PoliceProjectionV2.publicUnit(unit,owner,slot,c,stars,combatSnapshot);if(projected)policeUnits.push(projected);\n  }\n  if(c.leadOfficer){const projected=_xileG10PoliceProjectionV2.publicUnit(c.leadOfficer,owner,null,c,stars,combatSnapshot);if(projected)policeUnits.push(projected)}\n  if(_xileG10PoliceProjectionV2.pose(c.cruiser))policeUnits.push({id:'cruiser',x:c.cruiser.x,y:c.cruiser.y,cruiser:true,siren:true,room:c.room});\n }"
  ]
];
export async function composePoliceProjectionSources(model,armory,blobHash){
 if(typeof blobHash!=='function'||await blobHash(model)!==modelGitBlob||await blobHash(armory)!==armoryGitBlob)throw Error('exact shared Git blob pins required');
 const apply=(s,anchors)=>anchors.reduce((x,[a,b])=>{if(x.split(a).length!==2||x.includes(b))throw Error('source anchor mismatch');return x.replace(a,b)},s);
 const undo=(s,anchors)=>[...anchors].reverse().reduce((x,[a,b])=>{if(x.split(b).length!==2)throw Error('source inverse mismatch');return x.replace(b,a)},s);
 const m=apply(model,modelAnchors),a=apply(armory,armoryAnchors);
 if(undo(m,modelAnchors)!==model||undo(a,armoryAnchors)!==armory)throw Error('source inverse not exact');
 return {model:m,armory:a,inverse:(m,a)=>({model:undo(m,modelAnchors),armory:undo(a,armoryAnchors)})};
}
