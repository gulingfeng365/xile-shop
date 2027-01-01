// Source-only actual R1249 72-part source evidence. No game or SQL execution.
import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {composeR1249SealedModelFoodPlanning,originalStatisticsSha,candidateStatisticsSha,originalWorkerSha} from './compose-r1249-sealed-model-food-planning.mjs';
const sha=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
const raw=fs.readFileSync(process.argv[2],'utf8'),b=raw.slice(0,raw.indexOf('\r\n'));assert.equal(sha(raw),'03bde4285f78a798b6065dbbd413706cd3f180a7da8fd654da4a70500b975bd9');
const part=name=>{const p=raw.split(b+'\r\n').find(x=>x.startsWith('Content-Disposition: form-data; name="'+name+'"'));assert.ok(p);return p.slice(p.indexOf('\r\n\r\n')+4,-2)};
const original=part('world63-statistics-runtime.mjs'),worker=part('worker.js'),r=composeR1249SealedModelFoodPlanning(original,worker);
assert.equal(sha(original),originalStatisticsSha);assert.equal(sha(worker),originalWorkerSha);assert.equal(sha(r.candidate),candidateStatisticsSha);assert.equal(r.restore(r.candidate),original);
assert.throws(()=>composeR1249SealedModelFoodPlanning(original+' ',worker));assert.throws(()=>composeR1249SealedModelFoodPlanning(original,worker+' '));assert.throws(()=>r.restore(r.candidate+' '));
const marker='const xl5PublicRegionCore=(()=>{';assert.equal(r.candidate.slice(r.candidate.indexOf(marker)),original.slice(original.indexOf(marker)));assert.ok(r.candidate.includes('let y=p===t.XILE_OWNER_UID'));
const rpcStart='async function xl5AttachModelEconomy',rpcEnd=marker;assert.equal(r.candidate.slice(r.candidate.indexOf(rpcStart),r.candidate.indexOf(rpcEnd)),original.slice(original.indexOf(rpcStart),original.indexOf(rpcEnd)));
assert.ok(r.candidate.includes('r.portions+r.unmet===need&&r.unmet===r.stockGap+r.unaffordable?need:null'));
assert.ok(r.candidate.includes('modelFoodDemandServings:foodUnverified.has(t.id)?null:modelFoodDemandServings(values.get(t.id))'));
assert.ok(r.candidate.includes('referenceBasis:\'conditional-same-population-minor-composition-and-meal-rule\''));
assert.ok(r.candidate.includes('shortfallReferenceBasis:\'conditional-repeat-observed-model-supply-and-payment\''));
assert.ok(r.candidate.includes('actualConsumptionServings:null,actualDemandServings:null,actualStockUnits:null,actualRestockOrders:null,actualProductionCapacity:null'));
assert.ok(r.candidate.includes('模型需求与缺口均不作零值处理'));
const check=spawnSync(process.execPath,['--check','--input-type=module'],{input:r.candidate});assert.equal(check.status,0,check.stderr?.toString());
console.log(JSON.stringify(r.proof));
