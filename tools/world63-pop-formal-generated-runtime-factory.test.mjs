import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as baseline from '../development/society/world63-pop-generated-index.mjs';
import {generatedFormalCidProposal} from '../development/society/world63-pop-formal-durable.mjs';
import {createFormalGeneratedRangeRuntime} from '../development/society/world63-pop-formal-generated-runtime.mjs';
test('packed factory reuses frozen baseline without local index shadowing; default owner gate',async()=>{
 const api=createFormalGeneratedRangeRuntime(baseline),q={ordinal:1,epochId:'national-initial-world.formal.v2',epochAt:1802479753842};
 assert.equal(await api.generatedFormalCidProposal(q),await generatedFormalCidProposal(q));
 assert.equal(typeof api.attachAdmittedPopulationIndex,'function');
 assert.equal((await api.world63GeneratedAdmissionOwner(new Request('https://fixture.invalid/api/world/world63/pop-generated-admit'),{},()=>{throw Error('disabled route must not auth or write')})).status,404);
});
