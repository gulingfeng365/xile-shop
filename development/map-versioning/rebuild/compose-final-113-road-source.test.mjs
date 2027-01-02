// Caller supplies actual pinned source archive readers; no runtime or synthetic
// map is used. Independent artifact tests can invoke the same source contract.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {composeFinal113RoadSource as compose} from './compose-final-113-road-source.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function verifyExactFinal113Source(inputs){const a=compose(inputs);assert.equal(sha(a.bytes),'07e7d3efb78aedb3e3f4dc5835fb0167e69d09f86308dab88b0191f79dc62bac');assert.equal(a.receipt.cumulativeCounts.restoredOriginalRoads,113);assert.equal(a.receipt.cumulativeCounts.restoredOriginalHospitalBlocks,35);assert.equal(a.receipt.cumulativeCounts.retainedPriorInstitutionExpansionReferences,565);assert.equal(a.receipt.cumulativeLineage,3);assert.equal(a.receipt.exactPriorProofLineageVerified,true);let negative=0;for(const k of ['baseInventoryBytes','priorSevenProofBytes','source24ProofBytes','source24InventoryBytes','source24PackageBytes','source4ProofBytes','source4InventoryBytes','source4PackageBytes']){assert.throws(()=>compose({...inputs,[k]:Buffer.concat([inputs[k],Buffer.from(' ')])}));negative++;}return {bytes:a.bytes,evidence:{...a.receipt,exactRawTamperNegativeChecks:negative}};}
