import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixture=JSON.parse(readFileSync(new URL('./world63-rail-placed-visual-r799-proof.json',import.meta.url),'utf8'));
const baseTest=readFileSync(new URL('./world63-rail-placed-visual.test.mjs',import.meta.url),'utf8');
const helperSource=readFileSync(new URL('../world63-rail-placed-visual-packed.mjs',import.meta.url),'utf8');
// R799 native replay specifically executes the exact packed relevant controller
// bodies and hooks; it is not a claim of live browser runtime or a formal ride.
const asModule=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const hash=s=>createHash('sha256').update(s).digest('hex');
const f=fixture.publicFixture;
assert.equal(hash(f.rail),fixture.pin.rail);
assert.equal(hash(f.railtime),fixture.railTimeSha);
function once(s,re,next){
 const found=s.match(new RegExp(re.source,'gm'));assert.equal(found?.length,1,'#1211 exact harness changed');return s.replace(re,next)
}
let replay=baseTest;
for(const re of [/^import \{readFileSync\}[^\n]+\n/m,/^import \{checkpointRailArrival,[^\n]+\n/m,/^import \{patchRailVisualCity,[^\n]+\n/m])replay=once(replay,re,'');
replay=once(replay,/^const old=readFileSync[^\n]+\n/m,'const patches=railVisualPatchPlan();\n').replaceAll('R797','R799');
const timingModule=asModule(f.railtime);
const railActual=once(f.rail,/\.\/city2d-rail-time\.js\?v=[^']+/,timingModule);
const prelude='const {checkpointRailArrival,confirmedPendingRailArrival,clearPendingRailArrival}=await import('+JSON.stringify(asModule(railActual))+');\n'+
 'const {patchRailVisualCity,railVisualPatchPlan}=await import('+JSON.stringify(asModule(helperSource))+');\n'+
 'const old='+JSON.stringify(f.old+'\n// Capture the latest physics position\n'+f.oldHook)+',candidate='+JSON.stringify(f.candidate+'\n// Capture the latest physics position\n'+f.candidateHook)+';\n';
await import(asModule(prelude+replay));
