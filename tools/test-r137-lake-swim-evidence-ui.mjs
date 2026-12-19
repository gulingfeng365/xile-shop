import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Pin to decoded R137 (27efe3b1) arena/map geometry and official Worker.
if(process.argv.length!==6)throw Error('Usage: node tools/test-r137-lake-swim-evidence-ui.mjs ORIGINAL_MAP CANDIDATE_MAP GEOMETRY WORKER');
export function verifyLakeAssessment(before,after,geometry,workerCondition,assert) {
 const hunks=[
  {
    "old": "function swimTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}",
    "next": "// Only existing server evidence can certify this role. A missing, rejected, or\n// false legacy projection means unknown; no explicit negative source is connected.\nfunction lakeSwimAssessment(){\n const snapshot=society?.tradeSnapshot(),me=snapshot?.me,identity=society?.pedestrianIntentIdentity?.();\n const scope=society?.visualReturnScope(),generation=me?.generation===undefined?1:me.generation;\n if(snapshot?.readOnly!==true||!scope||snapshot.visualReturnScope!==scope||\n    society?.sessionRejected()||!identity?.cid||identity.scope!==scope||identity.cid!==me?.cid||\n    !Number.isSafeInteger(generation)||generation<1)return 'unknown';\n // Worker certifies actorCid and generation together before projecting this field.\n return me.sceneCondition?.swimTrained===true?'trained':'unknown';\n}\n// Keep the existing movement coefficient separate from the new evidence label.\n// This patch does not rebalance unknown or trained water movement.\nfunction legacySwimPaceTraining(){return society?.tradeSnapshot()?.me?.sceneCondition?.swimTrained===true}"
  },
  {
    "old": " const label=footing.kind==='shore'?'湖边浅水':swimTraining()?'湖中深水 · 已具备游泳能力':'湖中深水 · 未确认游泳能力，建议回岸';",
    "next": " const label=footing.kind==='shore'?'湖边浅水':lakeSwimAssessment()==='trained'?'湖中深水 · 已核验游泳资格':'湖中深水 · 游泳资格未核实，建议回岸';"
  },
  {
    "old": "  const waterPace=fast.manual*lakePace(waterBefore,swimTraining());",
    "next": "  const waterPace=fast.manual*lakePace(waterBefore,legacySwimPaceTraining());"
  },
  {
    "old": "   else tell(swimTraining()?'湖中深水 · 正在游泳。':'湖中深水 · 未确认游泳能力，请靠近岸边。');",
    "next": "   else tell(lakeSwimAssessment()==='trained'?'湖中深水 · 已核验游泳资格，正在游泳。':'湖中深水 · 游泳资格未核实，请靠近岸边。');"
  }
];
 let patched=before;
 for(const {old,next} of hunks){assert.equal(patched.split(old).length,2);patched=patched.replace(old,next)}
 assert.equal(after,patched,'only four read/label call-site anchors');
 function cut(src,a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return src.slice(i,j)}
 const physics=cut(geometry,'export function lakePace','// A deliberately local shore assist').replace(/^export /,'');
 // Exercise the exact certificate predicate read from the pinned official Worker.
 const truth=new Function(workerCondition+`
 function zc(){return {health:100,natural:40,naturalMax:40,protection:null}}
 function Uc(){return null}
 function h1(v,a,b){return Number.isSafeInteger(v)&&v>=a&&v<=b}
 return Bo;
 `)();
 const scope='official-scope',cid='positive-proof:cid',kind={kind:'deep'};
 const certified={actorCid:cid,generation:2,trained:true,certifiedAt:80};
 const role={cid,generation:2,swimming:certified};
 const sample=(me,overrides={})=>({me:me?{cid:me.cid,generation:me.generation,sceneCondition:truth(me,100)}:null,visualReturnScope:scope,readOnly:true,...overrides});
 function run(map,next,snapshot,{id={scope,cid},rejected=false,actualScope=scope,footing=kind}={}){
  const assessor=cut(map,next?'function lakeSwimAssessment(){':'function swimTraining(){','let shoreAssist=null;');
  const display=cut(map,'function showLakeStatus(footing){','function steer');
  return new Function('snapshot','id','rejected','actualScope','footing',`
   const society={tradeSnapshot:()=>snapshot,visualReturnScope:()=>actualScope,
    pedestrianIntentIdentity:()=>id,sessionRejected:()=>rejected};
   let shoreAssist=null;const canAssistShore=()=>true,controls={};
   const $=k=>controls[k]??={};
   `+physics+assessor+display+`
   showLakeStatus(footing);
   return {label:controls.world63LakeStatus?.textContent,pace:lakePace(footing,
    `+(next?'legacySwimPaceTraining()':'swimTraining()')+`),semantic:`+
    (next?'lakeSwimAssessment()':'null')+`};
  `)(snapshot,id,rejected,actualScope,footing)
 }
 const list=[['trained',sample(role)],['unknown',sample({...role,swimming:undefined})],
  ['unknown',sample({...role,swimming:{...certified,trained:false}})],
  ['unknown',sample({...role,swimming:{...certified,actorCid:'different:role'}})],
  ['unknown',sample({...role,swimming:{...certified,generation:1}})],
  ['unknown',sample({...role,swimming:{...certified,certifiedAt:101}})],
  ['unknown',sample(role),{id:{scope,cid:'different:role'}}],
  ['unknown',sample(role),{id:{scope:'old:scope',cid}}],
  ['unknown',sample(role),{rejected:true}],
  ['unknown',sample(role,{readOnly:false})],
  ['unknown',sample(null)],
  ['unknown',sample({...role,generation:null,swimming:{...certified,generation:1}})],
  ['trained',sample({...role,generation:undefined,swimming:{...certified,generation:1}})]];
 for(const [state,snapshot,flags] of list){
  const orig=run(before,false,snapshot,flags),newer=run(after,true,snapshot,flags);
  assert.equal(newer.semantic,state);
  assert.equal(newer.pace,orig.pace,'legacy water movement must not change');
  assert.match(newer.label,state==='trained'?/已核验游泳资格/:/游泳资格未核实/);
 }
 const shallow=run(after,true,sample(role),{footing:{kind:'shore'}});
 assert.equal(shallow.label,'湖边浅水');assert.equal(shallow.pace,.62);
}

const [before,after,geometry,worker]=process.argv.slice(2).map(p=>readFileSync(p,'utf8'));
const start=worker.indexOf('function Bo('),end=worker.indexOf('function s4',start+1);
assert.ok(start>=0&&end>start&&worker.slice(start,end).includes('swimTrained'),'pinned Worker certificate definition');
verifyLakeAssessment(before,after,geometry,worker.slice(start,end),assert);
console.log('14 scenarios: genuine certificate vs unknown, same role and scope, unchanged coefficients');
