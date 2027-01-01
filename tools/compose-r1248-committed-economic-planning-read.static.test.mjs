// Source-only validation against exact R1248 canonical typed MIME.
// Does not run SQL, Worker/game code, or access official data.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {composeR1248CommittedEconomicPlanningRead,originalEconomicPressureSha,candidateEconomicPressureSha,originalEconomicPressureHostPins} from './compose-r1248-committed-economic-planning-read.mjs';
const sha=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const raw=fs.readFileSync(process.argv[2],'utf8'),b=raw.slice(0,raw.indexOf('\r\n'));assert.equal(sha(raw),'b3ffaffcfb7a4fd4e971a117511d1205e7bb9af71d2324c1f7f2390f218c166d');
const part=name=>{const p=raw.split(b+'\r\n').find(x=>x.startsWith('Content-Disposition: form-data; name="'+name+'"'));assert.ok(p);return p.slice(p.indexOf('\r\n\r\n')+4,-2)};
const original=part('pop-formal-economic-pressure-runtime.mjs'),host=Object.fromEntries(Object.keys(originalEconomicPressureHostPins).map(n=>[n,part(n)])),r=composeR1248CommittedEconomicPlanningRead(original,host);
assert.equal(sha(original),originalEconomicPressureSha);assert.equal(sha(r.candidate),candidateEconomicPressureSha);assert.equal(r.restore(r.candidate),original);
assert.throws(()=>composeR1248CommittedEconomicPlanningRead(original+' ',host));assert.throws(()=>composeR1248CommittedEconomicPlanningRead(original,{...host,'worker.js':host['worker.js']+' '}));assert.throws(()=>r.restore(r.candidate+' '));
const prefix=original.slice(0,original.indexOf('export async function fetchFormalEconomicPressure'));assert.ok(r.candidate.startsWith(prefix)); // all prior actual capacity/trade/formulas stay byte-identical
const fetch=r.candidate.slice(r.candidate.indexOf('export async function fetchFormalEconomicPressure'));
assert.ok(!fetch.includes('await readAuthority(')&&!fetch.includes('h.clock')&&!fetch.includes('formal-clock-behind-snapshot'));
assert.match(fetch,/await authorize\(request,env\)!==uid/);assert.match(fetch,/viewerFinal\.epochId!==scope\.epochId/);assert.match(fetch,/economicSnapshotScopeStillValid/);
assert.ok(fetch.includes("snapshotTimeBasis:'committed-world-head',displayClockRequired:false,liveDisplayClockCompared:false,settlementTriggered:false"));
assert.ok(fetch.includes('currentAtCommittedHeadCheck:viewerFinal.world.version===head.version'));
assert.ok(fetch.includes('actualNationalSales:null,actualNationalConsumption:null,allNpcPurchasesKnown:false'));
const viewer=r.candidate.slice(r.candidate.indexOf('const committedEconomicViewerSQL='),r.candidate.indexOf('async function readCommittedEconomicViewer'));
assert.match(viewer,/SELECT u\.id uid,w\.version version/);assert.match(viewer,/b\.deposit IS NULL OR/);assert.match(viewer,/typeof\(b\.frozen\)/);assert.ok(!viewer.includes('SELECT b.deposit'));
const check=spawnSync(process.execPath,['--check','--input-type=module'],{input:r.candidate});assert.equal(check.status,0,check.stderr?.toString());
console.log(JSON.stringify(r.proof));
