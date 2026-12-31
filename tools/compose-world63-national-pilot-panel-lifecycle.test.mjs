import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeNationalPilotPanel,restoreNationalPilotPanel,priorPanel} from './compose-world63-national-pilot-panel-lifecycle.mjs';
import {nationalPilotJS} from '../development/society/world63-pop-national-panel.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),wrapper=s=>'const originalGate="protected-read-write"; const html="same";const panel='+s+';\nreturn panel;';
const unicode=(s,upper=false)=>Array.from(s,c=>c.charCodeAt(0)>127?'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')[upper?'toUpperCase':'toLowerCase']():c).join('');
test('exact one panel template in each reviewed literal encoding is reversible and unrelated bytes stay the same',()=>{
 for(const [style,literal] of [['raw','`'+priorPanel+'`'],['unicode','`'+unicode(priorPanel)+'`'],['unicode-upper','`'+unicode(priorPanel,true)+'`'],['quoted',JSON.stringify(priorPanel)],['quoted-unicode',unicode(JSON.stringify(priorPanel))]]){
  const src=wrapper(literal),candidate=composeNationalPilotPanel(src,sha(src));
  assert.equal(candidate.style,style);assert.equal(candidate.anchors,1);assert.equal(candidate.bindingsChange,0);
  assert.equal(Function(candidate.runtime)(),nationalPilotJS);assert.equal(restoreNationalPilotPanel(candidate.runtime,candidate.candidateSha,candidate.priorSha,style),src);
 }
});
test('variant without the exact runtime pin, missing or repeated original, or already composed panel rejects',()=>{
 const raw='`'+priorPanel+'`',src=wrapper(raw);
 assert.throws(()=>composeNationalPilotPanel(src,'0'.repeat(64)),/SHA/);
 for(const invalid of [wrapper('""'),src+raw,wrapper('`'+nationalPilotJS+'`')]){
  assert.throws(()=>composeNationalPilotPanel(invalid,sha(invalid)),/literal/);
 }
});
