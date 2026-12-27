// Source-only Team 10 composition; the publisher supplies exact verified
// Worker main bytes. This module does not contact Cloudflare, upload, or write.
import {createHash} from 'node:crypto';

export const priorDesk="async function caseDesk(db,s,id,{worldMs,paused},formal=false){\n const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')\n  .bind(actor,walkingPresenceSince()).first();\n const at=await presence(id);\n const clocked={...s,now:worldMs},law=codeView(s,Object.hasOwn(s.people,id)?s.people[id]:{});\n const own=Object.hasOwn(s.people,id)?s.people[id]?.policeCall:null;\n const incomingCity=formal?reviewLocation(own,worldMs):null;\n const finished=incomingCity!=null&&finishedReview(own,worldMs);\n const activeField=formal?fieldFor(s,id,worldMs):null;\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;\n const city=formal?reviewOfficer(s,id,worldMs,at??null):null;\n const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{\n  const q=p.policeCall;\n  if(caller===id||reviewLocation(q,worldMs)!==city||q.subjectScope&&!sameIdentity(p,q.subjectScope)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];\n  const active=activeReview(s,q,city,worldMs);\n  return !active||q.review.actor===id\n   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];\n }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);\n const d=formal&&sameIdentity(s.people[id],own?.subjectScope)?own?.dispatch:null;\n const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':\n  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':\n  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;\n const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),\n  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};\n const field=activeField?.call,fd=field?.dispatch;\n const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),\n  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:reviewLocation(field,worldMs),\n  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,\n  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;\n return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),\n  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})}}:{}),\n  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};\n}\n";
export const nextDesk="async function caseDesk(db,s,id,{worldMs,paused},formal=false){\n function scopedSubject(p,call){\n  const scope=call?.subjectScope;\n  return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);\n }\n function ownCall(p){\n  const call=p?.policeCall;\n  if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;\n  if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;\n  // Only a first-generation role which still has no CID may see the old\n  // unbound summary. This compatibility path does not grant desk authority.\n  const current=identity(p);\n  return current?.[0]===1&&current[1]===null?call:null;\n }\n const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')\n  .bind(actor,walkingPresenceSince()).first();\n const at=await presence(id);\n const me=Object.hasOwn(s.people,id)?s.people[id]:null;\n const clocked={...s,now:worldMs},law=codeView(s,me??{});\n const own=ownCall(me),currentSubject=formal&&scopedSubject(me,own);\n const incomingCity=currentSubject?reviewLocation(own,worldMs):null;\n const finished=incomingCity!=null&&finishedReview(own,worldMs);\n const activeField=formal?fieldFor(s,id,worldMs):null;\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;\n const city=formal?reviewOfficer(s,id,worldMs,at??null):null;\n const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{\n  const q=p.policeCall;\n  if(caller===id||reviewLocation(q,worldMs)!==city||!scopedSubject(p,q)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];\n  const active=activeReview(s,q,city,worldMs);\n  return !active||q.review.actor===id\n   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];\n }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);\n const d=currentSubject?own.dispatch:null;\n const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':\n  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':\n  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;\n const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),\n  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};\n const field=activeField?.call,fd=field?.dispatch;\n const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),\n  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:reviewLocation(field,worldMs),\n  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,\n  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;\n return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),\n  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})}}:{}),\n  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};\n}\n";
export const identityBoundary="const identity=p=>p&&Number.isSafeInteger(p.generation??1)&&(p.generation??1)>0&&\n (p.cid==null||typeof p.cid==='string'&&p.cid.length>0)?[p.generation??1,p.cid??null]:null;\nconst sameIdentity=(p,scope)=>{const i=identity(p);return !!i&&Array.isArray(scope)&&i[0]===scope[0]&&i[1]===scope[1]};\n";
const projectionGuards=['policeDispatch,policeReturn,...work','privatePoliceService'];
const nearbyPrivateKeys=['onlineSince','drive','registeredMotion','_deskPresenceProof','policeTrace'];
const nearbyRowKeys=['detail','scene','contest','carried','armory','leisure'];
const identifier='[A-Za-z_$][\\w$]*';
const flatFields='[\\w$,:.\\s]{1,2048}';
const field=new RegExp('^('+identifier+')(?:\\s*:\\s*('+identifier+'))?$');
const restField=new RegExp('^\\.\\.\\.\\s*('+identifier+')$');
// Restrict this proof to the known nearby-map projection: a flat row
// destructure and direct JSON rest, then an object spreading ONLY those two
// filtered rests. Property order and local aliases may vary after packing.
const nearbyProjection=new RegExp(
 '\\blegalStage\\s*:\\s*'+identifier+'\\?\\.stage\\s*,\\s*nearby\\s*:\\s*'+identifier+'\\.map\\s*\\(\\s*\\(\\s*\\{('+flatFields+')\\}\\s*\\)\\s*=>\\s*\\{\\s*'+
 '(?:let|const|var)\\s*\\{('+flatFields+')\\}\\s*=\\s*JSON\\.parse\\s*\\(\\s*('+identifier+')\\s*\\|\\|\\s*(?:"\\{\\}"|\'\\{\\}\')\\s*\\)\\s*'+
 '(?:;\\s*(?:let|const|var)\\s+|,\\s*)('+identifier+')\\s*=\\s*\\{\\s*\\.\\.\\.('+identifier+')\\s*,\\s*\\.\\.\\.('+identifier+')\\s*\\}', 'g');
function parseRest(pattern){
 const pieces=pattern.split(',').map(p=>p.trim());
 const rest=restField.exec(pieces.pop()??'')?.[1];
 if(!rest)return null;
 const fields=new Map(),bindings=new Set([rest]);
 for(const piece of pieces){
  const m=field.exec(piece);
  if(!m)return null;
  const [,name,alias]=m,binding=alias??name;
  if(fields.has(name)||bindings.has(binding))return null;
  fields.set(name,binding);bindings.add(binding);
 }
 return {fields,rest,bindings};
}
// The supported callback finishes by returning that same projected object.
// Fail closed on direct later use of removed bindings, on a different
// top-level return, or on unexpected lexical structure. This bounded
// source-shape proof is not a substitute for review of unrelated modules.
function projectedReturn(source,start,item,forbidden){
 const tokens=/\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|'(?:\\[\s\S]|[^'\\\r\n])*'|"(?:\\[\s\S]|[^"\\\r\n])*"|[A-Za-z_$][\w$]*|[0-9]+|[{}()[\].,:;!?~%+*=/|&<>^-]/y;
 tokens.lastIndex=start;
 let depth=1,returned=0;
 while(tokens.lastIndex-start<=32768){
  const t=tokens.exec(source)?.[0];
  if(!t)return false;
  if(!t.trim()||t.startsWith('//')||t.startsWith('/*'))continue;
  if(returned===1){if(t!==item)return false;returned=2;continue}
  if(returned===2&&t===';'){returned=3;continue}
  if(returned&&t!=='}')return false;
  if(t==='{'){depth++;continue}
  if(t==='}'){
   if(--depth===0)return returned>=2&&/^\s*\)/.test(source.slice(tokens.lastIndex,tokens.lastIndex+32));
   continue;
  }
  if(t==='return'&&depth===1){
   const tail=source.slice(tokens.lastIndex,tokens.lastIndex+item.length+128);
   const spacing=/^[ \t]+/.exec(tail);
   if(!spacing||!tail.slice(spacing[0].length).startsWith(item))return false;
   returned=1;continue;
  }
  if(forbidden.has(t)||((t.startsWith("'")||t.startsWith('"'))&&forbidden.has(t.slice(1,-1))))return false;
 }
 return false;
}
function hasNearbyPrivateProjection(source){
 const hits=[...source.matchAll(nearbyProjection)];
 if(hits.length!==1)return false;
 const [whole,rowPattern,detailPattern,parsed,item,rowRest,appearanceRest]=hits[0];
 const row=parseRest(rowPattern),appearance=parseRest(detailPattern);
 if(!row||!appearance||nearbyRowKeys.some(k=>!row.fields.has(k))||nearbyPrivateKeys.some(k=>!appearance.fields.has(k))||
    row.fields.get('detail')!==parsed||row.rest!==rowRest||appearance.rest!==appearanceRest||
    row.bindings.has(item)||appearance.bindings.has(item)||[...appearance.bindings].some(v=>row.bindings.has(v)))return false;
 return projectedReturn(source,hits[0].index+whole.length,item,new Set([parsed,...nearbyPrivateKeys.map(k=>appearance.fields.get(k)),...nearbyPrivateKeys]));
}
const sha=s=>createHash('sha256').update(s).digest('hex');
function exactSource(text,expected){
 if(typeof text!=='string'||!/^[0-9a-f]{64}$/.test(expected)||sha(text)!==expected)
  throw Error('exact active Worker main SHA required');
}
function single(text,before,after){
 if(text.split(before).length!==2)throw Error('missing or ambiguous police desk source boundary');
 return text.replace(before,()=>after);
}
function requirePriorSafeguards(source){
 if(source.split(identityBoundary).length!==2||projectionGuards.some(p=>!source.includes(p))||!hasNearbyPrivateProjection(source))
  throw Error('verified formal identity and prior #1061 projections required');
}
export function composeWorld63PoliceDeskRead(main,expectedMainSha){
 exactSource(main,expectedMainSha);
 requirePriorSafeguards(main);
 if(main.includes(nextDesk))throw Error('case desk candidate already present');
 const update=single(main,priorDesk,nextDesk),candidateMainSha=sha(update);
 if(restoreWorld63PoliceDeskRead(update,candidateMainSha,expectedMainSha)!==main)
  throw Error('unexpected unrelated Worker main changes');
 return {main:update,priorMainSha:expectedMainSha,candidateMainSha,
  priorDeskSha:sha(priorDesk),nextDeskSha:sha(nextDesk),changedFunctions:1,addedBindings:0};
}
export function restoreWorld63PoliceDeskRead(main,expectedMainSha,priorMainSha){
 exactSource(main,expectedMainSha);
 requirePriorSafeguards(main);
 const original=single(main,nextDesk,priorDesk);
 exactSource(original,priorMainSha);
 return original;
}
