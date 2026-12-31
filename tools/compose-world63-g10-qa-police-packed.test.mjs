import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {packedAnchors,composePackedQaPolice,restorePackedQaPolice} from './compose-world63-g10-qa-police-packed.mjs';
import {composeR750QaPoliceLegacyHealth} from './compose-world63-g10-qa-police-legacy-health.mjs';
import {steps as caller5Steps,nextGate as caller5NextGate} from './compose-world63-g10-qa-police-caller5.mjs';
const desk="async function caseDesk(db,s,id,{worldMs,paused},formal=false){\n function scopedSubject(p,call){\n  const scope=call?.subjectScope;\n  return Array.isArray(scope)&&scope.length===2&&sameIdentity(p,scope);\n }\n function ownCall(p){\n  const call=p?.policeCall;\n  if(!call||typeof call!=='object'||!Number.isSafeInteger(call.at)||call.at<0)return null;\n  if(Object.hasOwn(call,'subjectScope'))return scopedSubject(p,call)?call:null;\n  // Only a first-generation role which still has no CID may see the old\n  // unbound summary. This compatibility path does not grant desk authority.\n  const current=identity(p);\n  return current?.[0]===1&&current[1]===null?call:null;\n }\n const presence=actor=>db.prepare('SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?')\n  .bind(actor,walkingPresenceSince()).first();\n const at=await presence(id);\n const me=Object.hasOwn(s.people,id)?s.people[id]:null;\n const clocked={...s,now:worldMs},law=codeView(s,me??{});\n const own=ownCall(me),currentSubject=formal&&scopedSubject(me,own);\n const incomingCity=currentSubject?reviewLocation(own,worldMs):null;\n const finished=incomingCity!=null&&finishedReview(own,worldMs);\n const activeField=formal?fieldFor(s,id,worldMs):null;\n const assigned=!finished&&activeReview(s,own,incomingCity,worldMs)&&\n  reviewOfficer(s,own.review.actor,worldMs,(await presence(own.review.actor))??null)===incomingCity;\n const city=formal?reviewOfficer(s,id,worldMs,at??null):null;\n const queue=city==null?null:Object.entries(s.people).flatMap(([caller,p])=>{\n  const q=p.policeCall;\n  if(caller===id||reviewLocation(q,worldMs)!==city||!scopedSubject(p,q)||finishedReview(q,worldMs)||q.dispatch?.resolvedAt!=null||dispatchActive(s,caller,q,worldMs))return [];\n  const active=activeReview(s,q,city,worldMs);\n  return !active||q.review.actor===id\n   ?[{number:q.number,at:q.at,reason:helpKinds.get(q.kind),...(active?{mine:true}:{})}]:[];\n }).sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||a.at-b.at||a.number-b.number).slice(0,12);\n const d=currentSubject?own.dispatch:null;\n const dispatchStatus=d?(d.resolvedAt!=null?'dispatch-completed':\n  d.interruptedAt!=null||!dispatchActive(s,id,own,worldMs)?'dispatch-interrupted':\n  d.arrivedAt!=null?'dispatch-arrived':d.departedAt!=null?'dispatch-departed':'dispatch-assigned'):null;\n const stages=d?{dispatchAt:d.dispatchAt,...(d.departedAt!=null?{departedAt:d.departedAt}:{}),\n  ...(d.arrivedAt!=null?{arrivedAt:d.arrivedAt}:{}),...(d.resolvedAt!=null?{resolvedAt:d.resolvedAt}:{}),\n  ...(dispatchStatus==='dispatch-interrupted'?{interruptedAt:d.interruptedAt??Math.min(worldMs,d.until)}:{})}:{};\n const field=activeField?.call,fd=field?.dispatch;\n const fieldAssignment=formal&&field&&fd?{number:field.number,at:field.at,reason:helpKinds.get(field.kind),\n  stage:fd.arrivedAt!=null?'arrived':fd.departedAt!=null?'departed':'assigned',city:reviewLocation(field,worldMs),\n  x:field.location.x,y:field.location.y,dispatchAt:fd.dispatchAt,\n  ...(fd.departedAt!=null?{departedAt:fd.departedAt}:{}),...(fd.arrivedAt!=null?{arrivedAt:fd.arrivedAt}:{})}:null;\n return {paused,atScene:!!at,invitations:invitations(clocked,id),reports:publicCases(clocked,at,195),\n  ...(own&&helpKinds.has(own.kind)?{call:{at:own.at,reason:helpKinds.get(own.kind),\n   status:dispatchStatus||(finished?'review-completed':assigned?'review-assigned':'awaiting-review'),locationAttached:!!own.location,\n   ...(dispatchStatus?stages:finished?{completedAt:own.review.finishedAt}:assigned?{assignedAt:own.review.at}:{})}}:{}),\n  ...(fieldAssignment?{fieldAssignment}:{}),\n  ...(queue?{reviewQueue:queue}:{}),revision:law.revision,statutes:law.statutes};\n}\n",ownerBlock=" {\n  // Only change the owner's case children. Existing client reference\n  // strings remain unchanged until a separately approved reference plan.\n  const ownCase=visible.armory?.case;\n  if(ownCase&&typeof ownCase==='object'&&!Array.isArray(ownCase)&&(Object.hasOwn(ownCase,'units')||Object.hasOwn(ownCase,'leadOfficer'))){\n   const sceneNumber=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max?value:null;\n   const ownUnit=raw=>{\n    if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;\n    const condition=sceneCondition(raw,0);\n    const meter=condition.shield;\n    const shield=sceneNumber(meter?.value??raw.vitals?.natural,0,140);\n    const shieldMax=sceneNumber(meter?.max??30,0,140);\n    const recover=sceneNumber(raw.combatRecoverAt||raw.combatKnockdown?.until,0,Number.MAX_SAFE_INTEGER);\n    const publicUnit={health:sceneNumber(condition.health?.value,0,100),shield:shield!==null&&shieldMax!==null&&shield<=shieldMax?shield:null,shieldMax,\n     injury:['minor','major','requires-care'].includes(condition.injury)?condition.injury:null,down:!!(raw.down||raw.combatKnockdown),recoverAt:recover,recoverRealMs:10000};\n    if(typeof raw.id==='string')publicUnit.id=raw.id;\n    for(const axis of ['x','y'])if(Number.isFinite(raw[axis]))publicUnit[axis]=raw[axis];\n    for(const flag of ['armed','cruiser','hat'])if(typeof raw[flag]==='boolean')publicUnit[flag]=raw[flag];\n    if(['patrol','armed','tactical'].includes(raw.role))publicUnit.role=raw.role;\n    if(raw.kind==='police')publicUnit.kind=raw.kind;\n    if(raw.job==='警员')publicUnit.job=raw.job;\n    if(raw.color==='#365781')publicUnit.color=raw.color;\n    return publicUnit;\n   };\n   const projectedCase={...ownCase};\n   if(Object.hasOwn(ownCase,'units'))projectedCase.units=Array.isArray(ownCase.units)?ownCase.units.map(ownUnit).filter(Boolean):[];\n   if(Object.hasOwn(ownCase,'leadOfficer'))projectedCase.leadOfficer=ownUnit(ownCase.leadOfficer);\n   visible.armory={...visible.armory,case:projectedCase};\n  }\n }";
const hash=s=>createHash('sha256').update(s).digest('hex');
const patch=n=>packedAnchors.patches[n].before;
function fixture(){
 const near="function fixtureNear(results,record){return {legalStage:record?.stage,nearby:results.map(({detail,scene,contest,carried,armory,leisure,...p})=>{const {onlineSince,drive,registeredMotion,_deskPresenceProof,policeTrace,...appearance}=JSON.parse(detail||'{}');const item={...p,...appearance};return item})}}";
 const owner="function fixtureView(person,worldMs){const {vitals,privatePoliceService,policeCall,municipalCases,privatePaidShifts,waterRescue,...visible}=person;if(visible.work){const {policeDispatch,policeReturn,...work}=visible.work;visible.work=work}visible.sceneCondition=sceneCondition(person,worldMs,true);\n"+ownerBlock+"\nreturn visible}";
 const mfg="const _xlQaManufacturingGate=(()=>{async function gateQaManufacturingWrite(){return {handled:true,allowed:false}};return gateQaManufacturingWrite})();";
 // Parse-only packed spelling fixture; no real worker or requests execute.
 const worker=patch(0)+";while(true){"+patch(1)+patch(2)+"{}"+
  patch(3)+"null"+patch(4)+"}) ){} }}"+
  patch(5)+",S?t:'',S?n.request:'fixture','fixture',G,R,u)])}catch(j){throw j}break;}}";
 const entry="async function fixtureOwner(r,o){"+patch(6)+"return (dc.fetch(r,{"+patch(7)+"}";
 return 'var '+packedAnchors.clock+'\n'+packedAnchors.bind+'return {};})();\n'+desk+'\n'+near+'\n'+owner+'\n'+mfg+'\n'+worker+'\n'+entry;
}
test('all eight exact packed anchors compose, preserve prior guards, parse, and inverse byte for byte',()=>{
 const base=fixture();
 assert.doesNotThrow(()=>new Function(base));
 const changed=composePackedQaPolice(base,hash(base));
 assert.equal(changed.anchors,8);assert.equal(changed.addedBindings,0);assert.equal(changed.restoredExact,true);
 assert.doesNotThrow(()=>new Function(changed.main));
 assert.equal(restorePackedQaPolice(changed.main,changed.candidateSha,hash(base)),base);
 for(const p of packedAnchors.patches)assert.ok(changed.main.includes(p.after),p.name);
});
test('required SHA, each packed anchor and previous privacy protections fail closed',()=>{
 const base=fixture();
 assert.throws(()=>composePackedQaPolice(base,'0'.repeat(64)),/SHA/);
 for(const p of packedAnchors.patches){
  const bad=base.replace(p.before,'/* absent */');
  assert.throws(()=>composePackedQaPolice(bad,hash(bad)),/anchor|initialization|protection/);
 }
 for(const bad of [base.replace('waterRescue,...visible','other,...visible'),base.replace('policeTrace,...appearance','otherTrace,...appearance'),
  base+packedAnchors.patches[2].before,base.replace(ownerBlock,'/* absent private owner block */')])
  assert.throws(()=>composePackedQaPolice(bad,hash(bad)));
});
test('embedded already-reviewed gate is exact and remains denied without the approved configuration',async()=>{
 const source=readFileSync(new URL('../development/society/world63-qa-police-write-gate.mjs',import.meta.url),'utf8');
 const imports=["import {address} from '../../site/city2d-jobs.js';","import {column,row} from '../../site/city2d-region.js';","import {WALKING_PRESENCE_MS} from './presence.mjs';"];
 let stripped=source;for(const line of imports){assert.ok(stripped.includes(line));stripped=stripped.replace(line+'\n','')}
 stripped=stripped.replace(/^export /gm,'').trimEnd();
 // The historical #1147 installer must still match its original exact
 // gate. The approved health successor and proposed QA5-only successor
 // have their own independent exact byte checks; no production guard is relaxed.
 const current=stripped;
 if(current.includes("CALLER5_FLAG=")){
  for(const p of caller5Steps.slice().reverse()){
   assert.equal(stripped.split(p.after).length,2);stripped=stripped.replace(p.after,()=>p.before);
  }
  assert.ok(caller5NextGate.includes(current));
 }
 const closure=packedAnchors.patches[0].after.split('async function j7(')[0];
 // The original eight-anchor composer remains historical #1147 exactly.
 // Its successor changes one activePerson predicate only; do not reapply it.
 const old="  !p.deceased&&p.lifeStatus!=='deceased'&&Number.isFinite(p.health)&&p.health>0&&!p.suspended&&!p.incident&&",next=`  !p.deceased&&p.lifeStatus!=='deceased'&&!p.suspended&&!p.incident&&
  !Object.hasOwn(p,'combatKnockdown')&&!Object.hasOwn(p,'combatInjuredAt')&&!Object.hasOwn(p,'combatRecoverAt')&&p.sceneHazard?.rescue==null&&
  (!Object.hasOwn(p,'health')||Number.isSafeInteger(p.health)&&p.health>=1&&p.health<=100)&&`;
 assert.equal(stripped.split(next).length,2);assert.equal(closure.split(old).length,2);
 assert.ok(closure.includes(stripped.replace(next,old)));
 const successor=closure.replace(old,next);
 assert.ok(successor.includes(stripped));
 assert.equal(successor.replace(next,old),closure);
 assert.doesNotThrow(()=>new Function('e0','p2','V0','hh',successor+'\nreturn __g10QaPolice1147;'));
 await assert.rejects(composeR750QaPoliceLegacyHealth(Array.from({length:35},(_,i)=>({name:i===0?'worker.js':'fixture-'+i,body:closure}))),/exact main SHA/);
 const build=new Function('e0','p2','V0','hh',closure+'\nreturn __g10QaPolice1147;');
 const gate=build(()=>({i:0,j:0,id:'fixture'}),()=>0,()=>0,18000);
 const url='https://qa1.xn--fjqs1p.shop/api/world/world63/society';
 const request=new Request(url,{method:'POST',headers:{Origin:new URL(url).origin,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:'{}'});
 let calls=0;
 const answer=await gate.gateQaPoliceWrite(request,{},()=>{calls++;throw Error('default off must not authenticate')},()=>1000);
 assert.equal(answer.allowed,false);assert.equal(calls,0);
 const successorGate=new Function('e0','p2','V0','hh',successor+'\nreturn __g10QaPolice1147;')(()=>({i:0,j:0,id:'fixture'}),()=>0,()=>0,18000);
 const successorAnswer=await successorGate.gateQaPoliceWrite(request.clone(),{},()=>{calls++;throw Error('default off must not authenticate')},()=>1000);
 assert.equal(successorAnswer.allowed,false);assert.equal(calls,0);
});