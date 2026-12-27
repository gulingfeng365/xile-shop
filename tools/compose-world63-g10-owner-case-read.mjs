// Source-only worker composer. No Cloudflare or filesystem writes.
import {createHash} from 'node:crypto';
export const ownerPoliceReadBlock=" {\n  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=raw=>{\n    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string')publicUnit.id=raw.id;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.isArray(ownCase.units)?ownCase.units.map(ownUnit).filter(Boolean):[];\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }\n";
const id='[A-Za-z_$][\\w$]*';
const fields='[\\w$,:.\\s]{1,4096}';
const assignment=new RegExp('\\b('+id+')\\.sceneCondition\\s*=\\s*('+id+')\\s*\\(\\s*('+id+')\\s*,\\s*('+id+')\\s*,\\s*(?:true|!0)\\s*\\)\\s*;','g');
const bind=new RegExp('^('+id+')(?:\\s*:\\s*('+id+'))?$');
const tailRest=new RegExp('^\\.\\.\\.\\s*('+id+')$');
const escape=x=>x.replace(/[.*+?^$\{\}()|[\]\\]/g,'\\$&');
const hash=x=>createHash('sha256').update(x).digest('hex');
function exact(source,expected){
 if(typeof source!=='string'||!/^[a-f0-9]{64}$/.test(expected)||hash(source)!==expected)
  throw new Error('exact Worker main SHA required');
}
function destructure(pattern){
 const pieces=pattern.split(',').map(x=>x.trim()),rest=tailRest.exec(pieces.pop()??'')?.[1];
 if(!rest)return null;
 const names=new Set(),bindings=new Set([rest]);
 for(const item of pieces){
  const found=bind.exec(item);
  if(!found)return null;
  const [,name,alias]=found,binding=alias??name;
  if(names.has(name)||bindings.has(binding))return null;
  names.add(name);bindings.add(binding);
 }
 return {names,rest};
}
const localNames=new Set(['ownCase','sceneNumber','ownUnit','raw','condition','meter','shield','shieldMax','recover','publicUnit','axis','flag','projectedCase','value','min','max']);
function requireOwnerContext(source,match){
 const [,visible,condition,person,world]=match;
 if(localNames.has(visible)||localNames.has(condition)||visible===condition)throw new Error('unexpected projection alias');
 const prefix=source.slice(Math.max(0,match.index-8192),match.index);
 const roots=[...prefix.matchAll(new RegExp('\\bfunction\\s+'+id+'\\s*\\(\\s*'+escape(person)+'\\s*,\\s*'+escape(world)+'\\s*\\)\\s*\\{\\s*(?:const|let|var)\\s*\\{('+fields+')\\}\\s*=\\s*'+escape(person)+'\\s*;','g'))]
  .filter(m=>{const x=destructure(m[1]);return x?.rest===visible&&['vitals','privatePoliceService','policeCall','municipalCases','privatePaidShifts'].every(key=>x.names.has(key))});
 if(roots.length!==1)throw new Error('same owner private root proof required');
 const ownerBody=prefix.slice(roots[0].index+roots[0][0].length);
 if(/\\bfunction\\b/.test(ownerBody))throw new Error('owner boundary changed unexpectedly');
 const v=escape(visible);
 const guard=[...ownerBody.matchAll(new RegExp('\\b(?:const|let|var)\\s*\\{('+fields+')\\}\\s*=\\s*'+v+'\\.work\\s*;\\s*'+v+'\\.work\\s*=\\s*('+id+')(?=\\s*[;}])','g'))];
 const exactWork=guard.filter(m=>{const item=destructure(m[1]);return item?.rest===m[2]&&item.names.has('policeDispatch')&&item.names.has('policeReturn')});
 if(exactWork.length!==1)throw new Error('same owner prior #1061 work proof required');
 return {visible,condition};
}
function projection(source){
 const candidates=[...source.matchAll(assignment)].flatMap(match=>{
  try{return [{match,...requireOwnerContext(source,match)}]}catch{return []}
 });
 if(candidates.length!==1)throw new Error('unique owner playerView boundary required');
 const {match,visible,condition}=candidates[0];
 const text=ownerPoliceReadBlock.trimEnd().replace(/\b(?:visible|sceneCondition)\b/g,name=>name==='visible'?visible:condition);
 return {offset:match.index+match[0].length,insert:'\n'+text+'\n'};
}
function preserve(source,anchors){
 if(!Array.isArray(anchors)||anchors.length<2||anchors.some(k=>typeof k!=='string'||!k.length||source.split(k).length!==2))
  throw new Error('prior exact release safeguards missing or ambiguous');
}
export function composeOwnerPoliceCaseRead(source,expected,priorAnchors=[]){
 exact(source,expected);preserve(source,priorAnchors);
 if(source.includes('Existing client reference'))throw new Error('candidate already present');
 const {offset,insert}=projection(source);
 const main=source.slice(0,offset)+insert+source.slice(offset);
 const candidateSha=hash(main);
 if(restoreOwnerPoliceCaseRead(main,candidateSha,expected,priorAnchors)!==source)throw new Error('unrelated Worker bytes changed');
 return {main,priorSha:expected,candidateSha,changedFunctions:1,addedBindings:0};
}
export function restoreOwnerPoliceCaseRead(source,expected,prior,priorAnchors=[]){
 exact(source,expected);preserve(source,priorAnchors);
 const {offset,insert}=projection(source);
 if(source.slice(offset,offset+insert.length)!==insert)throw new Error('exact inserted owner projection required');
 const before=source.slice(0,offset)+source.slice(offset+insert.length);
 exact(before,prior);preserve(before,priorAnchors);return before;
}
