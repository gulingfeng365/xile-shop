// Build the parameterized, aggregate-only journey preflight from both public
// networks. This script cannot connect to a database or read any player's trip.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {readArtifact} from '../../artifact.mjs';
import {parentPin} from '../../station-scan.mjs';
import {retirementInventory} from '../../official/journey-inventory.mjs';
import {join} from 'node:path';

const [root,pinFile,dest]=process.argv.slice(2);
assert.ok(root&&pinFile&&dest);
const parent=readArtifact(join(import.meta.dirname,'../../candidate'),parentPin);
const child=readArtifact(root,JSON.parse(readFileSync(pinFile)));
const {decisions,through}=child.manifest.stationReview;
const removed=new Set([...decisions.map(d=>d.line),...through.flatMap(t=>t.members)]);
assert.equal(removed.size,decisions.length+child.manifest.summary.streets.throughMembers);
const entries=[];
for(const {id,lines} of child.manifest.districts){
 const retained=new Set(lines);
 for(const line of parent.district(id).metro.lines){
  assert.equal(removed.has(line.id),!retained.has(line.id));
  if(!retained.has(line.id))entries.push(line);
 }
}
assert.equal(entries.length,removed.size);
const query=retirementInventory(parentPin,entries);
writeFileSync(dest,JSON.stringify(query),{flag:'wx',mode:0o600});
console.log(JSON.stringify({from:parentPin.revision,to:child.pin.revision,lines:entries.length,
 gatesAndPlatforms:JSON.parse(query.params[2]).reduce((s,[,a])=>s+a.length,0)}));
