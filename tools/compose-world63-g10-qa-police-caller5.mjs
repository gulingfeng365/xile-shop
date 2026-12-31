// #G10: exact alternate caller QA5-only release of the existing protected
// QA police gate. Source-only; no production config, identity or state access.
import {createHash} from 'node:crypto';
import {reviewedQaGate,legacyHealthApproval,existingQaWiring} from './compose-world63-g10-police-scope-packed.mjs';
export const steps=[
  {
    "before": "const PATH='/api/world/world63/society',FLAG='owner-approved-qa-police-v1';",
    "after": "const PATH='/api/world/world63/society',FLAG='owner-approved-qa-police-v1',CALLER5_FLAG='owner-approved-qa-police-caller5-v1';"
  },
  {
    "before": " if(env?.WORLD63_QA_POLICE_ACTIVE!==FLAG||!text(env.XILE_OWNER_UID))return null;",
    "after": " const mode=env?.WORLD63_QA_POLICE_ACTIVE,caller5=mode===CALLER5_FLAG;\n if((mode!==FLAG&&!caller5)||!text(env.XILE_OWNER_UID))return null;"
  },
  {
    "before": "   g.expiresAt-g.startsAt>MAX_WINDOW||!validTime(g,now))return null;",
    "after": "   g.expiresAt-g.startsAt>(caller5?5*60*1000:MAX_WINDOW)||!validTime(g,now))return null;"
  },
  {
    "before": "  if(!person(g.caller,false)||g.caller.host!=='qa1.xn--fjqs1p.shop'||\n   g.officer!==null&&(!person(g.officer,true)||g.caller.host===g.officer.host||g.caller.uid===g.officer.uid||g.caller.cid===g.officer.cid))return null;",
    "after": "  if(!person(g.caller,false)||g.caller.host!==(caller5?'qa5.xn--fjqs1p.shop':'qa1.xn--fjqs1p.shop')||\n   caller5&&g.officer!==null||g.officer!==null&&(!person(g.officer,true)||g.caller.host===g.officer.host||g.caller.uid===g.officer.uid||g.caller.cid===g.officer.cid))return null;"
  }
];
export const priorGate=reviewedQaGate.replace(legacyHealthApproval.before,()=>legacyHealthApproval.after);
const hash=s=>createHash('sha256').update(s).digest('hex'),count=(s,x)=>s.split(x).length-1;
if(count(reviewedQaGate,legacyHealthApproval.before)!==1||hash(priorGate)!=='75cb8a9a554c7be96585c07ff2c9e5ebfd25f8c149b25cb9a48ba03300e9dff7')throw Error('exact already-reviewed QA police gate unavailable');
function patch(g){let s=g;for(const p of steps){if(count(s,p.before)!==1||count(s,p.after)!==0)throw Error('exact caller-only scope anchor mismatch');s=s.replace(p.before,()=>p.after)}return s}
export const nextGate=patch(priorGate);
function exact(s,h){if(typeof s!=='string'||!(/^[0-9a-f]{64}$/).test(h)||hash(s)!==h)throw Error('exact prior main SHA required')}
function wiring(s){if(existingQaWiring.some(x=>count(s,x)!==1))throw Error('unchanged existing QA gateway and receipt wiring required')}
export function composeQaPoliceCaller5(source,expected){
 exact(source,expected);wiring(source);
 if(count(source,priorGate)!==1||count(source,nextGate)!==0)throw Error('complete prior approved QA police gate unique');
 const main=source.replace(priorGate,()=>nextGate);wiring(main);const candidateSha=hash(main);
 if(restoreQaPoliceCaller5(main,candidateSha,expected)!==source)throw Error('inverse mismatch');
 return {main,priorSha:expected,candidateSha,anchors:1,gateChanges:steps.length,addedBindings:0,priorGateSha:hash(priorGate),nextGateSha:hash(nextGate),restoredExact:true};
}
export function restoreQaPoliceCaller5(source,expected,priorSha){
 exact(source,expected);wiring(source);if(count(source,nextGate)!==1||count(source,priorGate)!==0)throw Error('complete candidate QA police gate unique');
 const main=source.replace(nextGate,()=>priorGate);exact(main,priorSha);wiring(main);return main;
}
