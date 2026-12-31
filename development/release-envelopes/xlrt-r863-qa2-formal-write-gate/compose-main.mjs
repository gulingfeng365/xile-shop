// Release composer: only the exact QA formal gate hook in qc.fetch, with
// the previous manufacturing/police/helmet/campus gates left byte-identical.
const hook="const _xlQaManufacturingGate=(()=>{";
const bodyBefore="const qaGate=await _xlQaManufacturingGate(r,o,A2);let __g10QaOwnerGrant1147,__g10QaOwnerArmor;if(qaGate.handled&&!qaGate.allowed){";
const bodyAfter="const qaGate=await _xlQaManufacturingGate(r,o,A2);const __xlrtFormalQA=await __xlrtQAFormalWriteGate(r,o,A2);if(__xlrtFormalQA.handled&&!__xlrtFormalQA.allowed)return __xlrtFormalQA.response;let __g10QaOwnerGrant1147,__g10QaOwnerArmor;if(qaGate.handled&&!qaGate.allowed&&!__xlrtFormalQA.allowed){";
const imported="import {gateQAFormalEncounterWrite as __xlrtQAFormalWriteGate} from './xlrt-qa-formal-write-gate.mjs';"+hook;
const unique=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique official gate anchor required: '+a.slice(0,80));return s.replace(a,b)};
export function composeQAFormalGateMain(main){const candidate=unique(unique(main,hook,imported),bodyBefore,bodyAfter);const reversed=unique(unique(candidate,bodyAfter,bodyBefore),imported,hook);if(reversed!==main)throw Error('unrelated code modified');return candidate}
