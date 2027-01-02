import test from 'node:test';
import assert from 'node:assert/strict';
import {createFVisualDraftManager,createFVisualDraftHttpHandler} from './xl-map-02-f-draft-manager.mjs';
import {renderFVisualDraftUI} from './xl-map-02-f-draft-ui.mjs';
test('no owner dependencies/auth means no candidate manager or UI',()=>{
 assert.throws(()=>createFVisualDraftManager(),/explicit owner/);
 assert.throws(()=>createFVisualDraftHttpHandler(),/manager required/);
 assert.throws(()=>renderFVisualDraftUI({}),/UI data required/);
});
