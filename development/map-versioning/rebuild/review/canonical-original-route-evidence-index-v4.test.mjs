// Canonical immutable source-only replay; no game imports or runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {appendCanonicalBridgeBankEvidenceV4 as append,recoverCanonicalV3} from './canonical-original-route-evidence-index-v4.mjs';
const checkout=process.argv[2];assert(checkout,'usage: node test <Git checkout containing exact source refs>');
const prefix='development/map-versioning/rebuild/review/evidence/',git=(ref,path)=>execFileSync('git',['-C',checkout,'show',ref+':'+prefix+path],{maxBuffer:8*1024*1024}),read=(ref,path)=>gunzipSync(Buffer.from(git(ref,path).toString().trim(),'base64')),sha=x=>createHash('sha256').update(x).digest('hex');
const input={baseV3:git('3cdd6fdf26714463abec6e660bbc3b5f9d14eb50','canonical-original-route-evidence-index-v3/index-proof.json'),original:read('aa75d0592ce65efa21e33a108f3c9a1630bcc997','native-original-bridge-deck-local-v1/review.json.gzip.b64'),current:read('b7bc58bcba21e75830d62567342da35be1162140','current-bridge-local-deck-completion-v1/review.json.gzip.b64'),first:read('7cf7b8d5df821a4f7a98568fda4ca0ce4ec03306','original-bridge-bank-native-source-v1/review.json.gzip.b64'),second:read('8b2c786fd39cd984a0292e0c05564adb97f8fcdb','original-bridge-bank-native-source-v2/review.json.gzip.b64'),expanded:read('397401d553bc906f4cc7214febb04459eaa9e835','original-bridge-bank-native-expanded-v3/review.json.gzip.b64')};
const result=await append(input),raw=Buffer.from(JSON.stringify(result)+'\n'),expectedGz=Buffer.from(readFileSync(new URL('./evidence/canonical-original-route-evidence-index-v4/index-proof.json.gzip.b64',import.meta.url),'utf8').trim(),'base64');
assert.equal(sha(expectedGz),'af0028450f57e04806a3700e44f7c5105d48eea1948bec4a725c8ca64b4a102f');assert.equal(sha(raw),'94e5ba90fef0a9250f4d5cee32f835d47573feeb5d3e1c5f4568f0cfcd63376f');assert.equal(raw.length,116997);assert.deepEqual(raw,gunzipSync(expectedGz));assert.deepEqual(Buffer.from(await recoverCanonicalV3(result)),input.baseV3);assert.equal(result.bridgeSupplementSHA,'242f3b18ae5bcb6109231ec06d538a1498d805f83538ba2e38452d3751f6d51b');assert.equal(result.rows.length,127);assert.equal(result.originalLocators,6043);assert.equal(result.topologyVetoDistricts,263);assert.equal(result.mayActivate,false);
let negatives=0;for(const k of Object.keys(input)){const n=Buffer.from(input[k]);n[0]^=1;await assert.rejects(()=>append({...input,[k]:n}));negatives++}
console.log(JSON.stringify({rawSHA:sha(raw),bytes:raw.length,counts:result.counts,negative:negatives,exactV3Inverse:true,formalRouteAuthority:result.formalRouteAuthority,actualOfficialTravel:result.actualOfficialTravel}));
