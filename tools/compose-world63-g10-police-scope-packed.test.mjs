import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {identityAnchors,reviewedQaGate,existingQaWiring,legacyHealthApproval,composeFormalPoliceScope,restoreFormalPoliceScope} from './compose-world63-g10-police-scope-packed.mjs';
const desk="async function caseDesk(db,s,id,{worldMs,paused},formal=false){\n function scopedSubject(p,call){\n  const scope=call?.subjectScope;\n  return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);\n }\n function ownCall(p){\n  const call=p?.policeCall;\n  if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;\n  if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;\n  // Only a first-generation role which still has no CID may see the old\n  // unbound summary. This compatibility path does not grant desk authority.\n  const current=identity(p);\n  return current?.[0]===1&&current[1]===null?call:null;\n }\n const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')\n  .bind(actor,walkingPresenceSince()).first();\n const at=await presence(id);\n const me=Object.hasOwn(s.people,id)?s.people[id]:null;\n const clocked={...s,now:worldMs},law=codeView(s,me??{});\n const own=ownCall(me),currentSubject=formal&&scopedSubject(me,own);\n const incomingCity=currentSubject?reviewLocation(own,worldMs):null;\n const finished=incomingCity!=null&&finishedReview(own,worldMs);\n const activeField=formal?fieldFor(s,id,worldMs):null;\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;\n const city=formal?reviewOfficer(s,id,worldMs,at??null):null;\n const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{\n  const q=p.policeCall;\n  if(caller===id||reviewLocation(q,worldMs)!==city||!scopedSubject(p,q)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];\n  const active=activeReview(s,q,city,worldMs);\n  return !active||q.review.actor===id\n   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];\n }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);\n const d=currentSubject?own.dispatch:null;\n const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':\n  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':\n  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;\n const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),\n  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};\n const field=activeField?.call,fd=field?.dispatch;\n const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),\n  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:reviewLocation(field,worldMs),\n  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,\n  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;\n return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),\n  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})}}:{}),\n  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};\n}\n",ownerBlock=" {\n  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=raw=>{\n    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string')publicUnit.id=raw.id;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.isArray(ownCase.units)?ownCase.units.map(ownUnit).filter(Boolean):[];\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }";
const hash=s=>createHash('sha256').update(s).digest('hex');
const feedback='游戏事件已受理；本回执不确认警员出勤或到场。';
const escaped=s=>[...s].map(c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')).join('');
function fixture(outer=false,packed=false,gate=reviewedQaGate){
 const near="function fixtureNear(results,record){return {legalStage:record?.stage,nearby:results.map(({detail,scene,contest,carried,armory,leisure,...p})=>{const {onlineSince,drive,registeredMotion,_deskPresenceProof,policeTrace,...appearance}=JSON.parse(detail||'{}');const item={...p,...appearance};return item})}}";
 const owner="function fixtureView(person,worldMs){const {vitals,privatePoliceService,policeCall,municipalCases,privatePaidShifts,waterRescue,...visible}=person;if(visible.work){const {policeDispatch,policeReturn,...work}=visible.work;visible.work=work}visible.sceneCondition=sceneCondition(person,worldMs,true);\n"+ownerBlock+"\nreturn visible}";
 const manufacturer="const _xlQaManufacturingGate=(()=>{async function gateQaManufacturingWrite(){return {handled:true,allowed:false}};return gateQaManufacturingWrite})();";
 const text=packed?escaped:x=>x;
 const report="function fictionalReport(check,status){return check(true,'"+text('对应条文已经变更')+"'),check(true,'"+text('事件已受理')+"'),check(status==='accepted','"+text('当事人记录不存在')+"'),'"+text(feedback)+"'}";
 const scope=identityAnchors.oldId+'\n'+(outer?identityAnchors.helpers:'')+'const finalDispatch=d=>!!d;\n';
 return [scope,...identityAnchors.anchors.map(p=>p.before),desk,near,owner,manufacturer,report,gate,...existingQaWiring].join('\n');
}
test('both prior helper layouts compose and inverse byte-for-byte while retaining exact read views and prior receipt wording',()=>{
 for(const [outer,packed] of [[false,false],[true,true],[false,true]]){
  const source=fixture(outer,packed);
  const result=composeFormalPoliceScope(source,hash(source));
  assert.equal(result.variant,outer?'existing-outer-read-helpers':'local-read-helpers');
  assert.equal(result.anchors,5);assert.equal(result.addedBindings,0);assert.equal(result.restoredExact,true);
  assert.ok(result.main.includes(desk));assert.ok(result.main.includes(ownerBlock));
  assert.ok(result.main.includes(packed?escaped(feedback):feedback));
  assert.ok(result.main.includes(reviewedQaGate));assert.ok(existingQaWiring.every(x=>result.main.includes(x)));
  assert.equal(restoreFormalPoliceScope(result.main,result.candidateSha,hash(source),result.variant),source);
  assert.throws(()=>restoreFormalPoliceScope(result.main,result.candidateSha,hash(source),outer?'local-read-helpers':'existing-outer-read-helpers'),/SHA/);
 }
});
test('missing or changed scope, existing QA wiring, prior privacy or legal receipt anchor fails closed',()=>{
 const source=fixture();
 assert.throws(()=>composeFormalPoliceScope(source,'0'.repeat(64)),/SHA/);
 for(const bad of [
  ...identityAnchors.anchors.map(p=>source.replace(p.before,'/* absent */')),
  source.replace(existingQaWiring[2],'/* absent QA receipt scope */'),
  source.replace(reviewedQaGate,reviewedQaGate+'/* unrelated bytes */').replace("const minted=new WeakSet();","const minted=new Map();"),
  source.replace('waterRescue,...visible','wrong,...visible'),
  source.replace('policeTrace,...appearance','other,...appearance'),
  source.replace('对应条文已经变更','other'),
  source+identityAnchors.anchors[1].before
 ])assert.throws(()=>composeFormalPoliceScope(bad,hash(bad)));
});
test('new outer helper and unchanged local read helper compile together; exact scope rejects trailing tuple material',()=>{
 const source='const identity=p=>p?[p.generation,p.cid]:null;\n'+identityAnchors.newId+'\n'+identityAnchors.helpers+'\nconst finalDispatch=d=>!!d;\n'+identityAnchors.anchors.map(x=>x.after).join('\n')+'\n'+desk+'\nreturn {sameIdentity,scopedSubject,ownCall};';
 const api=new Function(source)(),p={generation:2,cid:'fixture-role'};
 assert.equal(api.sameIdentity(p,[2,'fixture-role']),true);
 assert.equal(api.sameIdentity(p,[2,'fixture-role','unexpected']),false);
 assert.equal(api.sameIdentity(p,[3,'fixture-role']),false);
 const call={at:1,subjectScope:[2,'fixture-role']};
 p.policeCall=call;
 assert.equal(api.ownCall(p),call);assert.equal(api.ownCall({...p,cid:'fixture-other'}),null);
 assert.equal(api.ownCall({...p,policeCall:{...call,subjectScope:[2,'fixture-role','unexpected']}}),null);
});
test('only the exact approved #1148 complete activePerson delta is whitelisted; no new gate is inserted',()=>{
 assert.equal(legacyHealthApproval.sourceCommit,'f44e9995abf3254facd3d02e63ece5537b76dfdc');
 assert.equal(legacyHealthApproval.mergeCommit,'a219dd99960e2d93256848de7fc84d2f4056cd22');
 assert.equal(reviewedQaGate.split(legacyHealthApproval.before).length,2);
 const updatedGate=reviewedQaGate.replace(legacyHealthApproval.before,()=>legacyHealthApproval.after);
 assert.notEqual(updatedGate,reviewedQaGate);
 const source=fixture(false,false,updatedGate);
 const result=composeFormalPoliceScope(source,hash(source));
 assert.equal(result.approvedLegacyHealthCommit,legacyHealthApproval.sourceCommit);
 assert.equal(result.priorQaGateSha,hash(updatedGate));assert.ok(result.main.includes(updatedGate));
 assert.equal(restoreFormalPoliceScope(result.main,result.candidateSha,hash(source),result.variant),source);
 const unrelated=source.replace('const minted=new WeakSet();','const minted=new Map();');
 assert.throws(()=>composeFormalPoliceScope(unrelated,hash(unrelated)),/QA gate differs/);
 const unapproved=fixture(false,false,reviewedQaGate.replace('Number.isFinite(p.health)&&p.health>0','Number.isFinite(p.health??100)&&(p.health??100)>0'));
 assert.throws(()=>composeFormalPoliceScope(unapproved,hash(unapproved)),/QA gate differs/);
 const incomplete=source.replace("!Object.hasOwn(p,'combatKnockdown')&&",'');
 assert.throws(()=>composeFormalPoliceScope(incomplete,hash(incomplete)),/QA gate differs/);
});

import {composeFormalPoliceScopeR759,restoreFormalPoliceScopeR759} from './compose-world63-g10-police-scope-packed.mjs';
import {anchors as releasedClockAnchors} from './compose-world63-g10-clock-step-packed.mjs';
import {afterAnchor as releasedCustodyAnchor} from './compose-world63-g10-custody-exit-packed.mjs';
test('R759 rebase preserves all four earlier released exact anchors plus the authorized legacy health gate',()=>{
 const gate=reviewedQaGate.replace(legacyHealthApproval.before,()=>legacyHealthApproval.after);
 const previous=[...releasedClockAnchors.map(x=>x.next),releasedCustodyAnchor];
 const source=[fixture(false,true,gate),...previous].join('\n');
 const c=composeFormalPoliceScopeR759(source,hash(source));
 assert.equal(c.priorClockAnchors,3);assert.equal(c.priorCustodyAnchors,1);
 assert.equal(c.approvedLegacyHealthCommit,legacyHealthApproval.sourceCommit);
 assert.ok(previous.every(k=>c.main.split(k).length===2));
 assert.equal(restoreFormalPoliceScopeR759(c.main,c.candidateSha,c.priorSha,c.variant),source);
 for(const k of previous){for(const bad of [source.replace(k,'/* missing previous approved code */'),source+'\n'+k]){
  assert.throws(()=>composeFormalPoliceScopeR759(bad,hash(bad)),/R759 released/);
 }}
});
