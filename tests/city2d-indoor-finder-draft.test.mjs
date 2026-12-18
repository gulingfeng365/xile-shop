import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createIndoorFinderDraft} from '../site/city2d-indoor-finder-draft.mjs';

const a={scope:'a'.repeat(64),generation:1},b={scope:'b'.repeat(64),generation:1};
const target={term:' 喜乐城营造社 ',key:'door:district-0-9',indoor:true,explicitSelection:true};
const open={atStreet:true,explicitFinderOpen:true};
const choose={atStreet:true,explicitSelection:true,revalidatedKey:target.key};
const saved={term:target.term.trim(),key:target.key};

test('records exactly the query and key, not a route, even while a trip exists',()=>{
 const active=Object.freeze({state:'riding',generation:1});
 const model=createIndoorFinderDraft();
 const tripSnapshot=JSON.stringify(active);
 assert.equal(model.remember(a,{...target,point:[3,4],active}),true);
 assert.deepEqual(model.reopen(a,open),saved);
 assert.equal(JSON.stringify(active),tripSnapshot);
});
test('exiting by itself, opening indoors, and passive polling cannot resume or consume',()=>{
 const model=createIndoorFinderDraft(); model.remember(a,target);
 assert.equal(model.reopen(a,{atStreet:true}),null);
 assert.equal(model.reopen(a,{explicitFinderOpen:true}),null);
 assert.equal(model.clearAfterManualSelection(a,{atStreet:true,revalidatedKey:target.key}),false);
 assert.deepEqual(model.reopen(a,open),saved);
});
test('changed and absent targets do not silently authorize a new one',()=>{
 const model=createIndoorFinderDraft();model.remember(a,target);
 assert.equal(model.clearAfterManualSelection(a,{...choose,revalidatedKey:'door:another'}),false);
 assert.deepEqual(model.reopen(a,open),saved);
 assert.equal(model.clearAfterManualSelection(a,choose),true);
 assert.equal(model.reopen(a,open),null);
});
test('identity change, lost verification, and character replacement all irrevocably discard',()=>{
 for(const other of [b,null,undefined,{...a,generation:2}, {scope:'',generation:1}]){
  const model=createIndoorFinderDraft();model.remember(a,target);
  assert.equal(model.reopen(other,open),null);
  assert.equal(model.reopen(a,open),null);
 }
});
test('revocation and new document never recover another draft',()=>{
 const model=createIndoorFinderDraft(); model.remember(a,target);
 assert.equal(createIndoorFinderDraft().reopen(a,open),null);
 model.revoke();assert.equal(model.reopen(a,open),null);
});
test('inactive, nonmanual, out-of-bounds, and unknown identity cannot create drafts',()=>{
 const model=createIndoorFinderDraft();
 for(const sample of [{...target,term:''},{...target,key:''},{...target,term:'中'.repeat(81)},
   {...target,key:'x'.repeat(257)},{...target,indoor:false},{...target,explicitSelection:false}]){
  assert.equal(model.remember(a,sample),false);
 }
 assert.equal(model.remember({scope:'a'.repeat(64),generation:0},target),false);
 assert.equal(model.remember(null,target),false);assert.equal(model.reopen(a,open),null);
});
