import {test} from 'node:test';
import assert from 'node:assert/strict';
import {currentExamCancellation as valid} from './world63-exam-cancel.mjs';
test('the current formal exam and cancellation must agree on scope, vacancy and paper',()=>{
 const scope='a'.repeat(64),exam={firm:0,role:0,question:{ticket:8}};
 const command={type:'exam',op:'cancel',scope,firm:0,role:0,ticket:8};
 assert.equal(valid(exam,command,scope),true);
 for(const changed of [{firm:1},{role:1},{question:{ticket:9}},{question:null}])
  assert.equal(valid({...exam,...changed},command,scope),false);
 for(const changed of [{scope:'b'.repeat(64)},{op:'answer'},{type:'school'},{firm:'0'},{role:null},{ticket:'8'},{ticket:0},{scope:undefined}])
  assert.equal(valid(exam,{...command,...changed},scope),false);
 assert.equal(valid(null,command,scope),false);
 assert.equal(valid(exam,{...command,scope:null},null),false);
});
