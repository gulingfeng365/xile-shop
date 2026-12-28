import test from 'node:test';
import assert from 'node:assert/strict';
import {previewData,renderQinglanInteractive} from './xl-map-02-f-preview.mjs';
test('standalone preview contains six exact districts, scope, controls and no claim of activation',()=>{
 const p=previewData(),html=renderQinglanInteractive(p);
 assert.equal(p.districts.length,6);assert.equal(p.coverage.blocks,54);assert.equal(p.coverage.bUnknownDoors,126);
 assert.ok(html.includes('connect-src \'none\''));
 assert.ok(html.includes('同一几何'));assert.ok(html.includes('id="district"'));assert.ok(html.includes('data-tree-review'));
 assert.ok(html.includes('非正式施工'));
 assert.throws(()=>renderQinglanInteractive({...p,activationEligible:true}),/unexpected preview scope/);
 const untrusted=structuredClone(p);untrusted.districts[0].name='</script><script>alert(1)</script>';
 assert.ok(!renderQinglanInteractive(untrusted).includes(untrusted.districts[0].name));
});
