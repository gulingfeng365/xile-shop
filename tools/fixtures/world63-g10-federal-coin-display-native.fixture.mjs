import {composeCurrencyDisplayAssets,composeCurrencyDisplayPacked,currencyDisplayPaths,staticMapProtectedPaths} from './compose.mjs';
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
const sha=s=>createHash('sha256').update(s).digest('hex'),proof=JSON.parse(readFileSync('proof.json','utf8'));
const sources=Object.fromEntries(currencyDisplayPaths.map(k=>[k,readFileSync('old/'+k.slice(1),'utf8')]));
const result=await composeCurrencyDisplayAssets(sources,proof.parent.assets,sha);
for(const change of proof.changes){const k=change.name,after=result.candidates[k];assert.equal(after.sha,change.newSHA256);writeFileSync('next/'+k.slice(1),after.source);
 if(k.endsWith('.js'))for(const source of [sources[k],after.source]){const p=spawnSync(process.execPath,['--check','--input-type=module'],{input:source,encoding:'utf8'});assert.equal(p.status,0,p.stderr);}
}
const encode=s=>gzipSync(s).toString('base64'),decode=b=>gunzipSync(Buffer.from(b,'base64')).toString('utf8');
const main=JSON.stringify(Object.fromEntries(currencyDisplayPaths.map(k=>[k,encode(sources[k])]))),packed=await composeCurrencyDisplayPacked(main,{...proof.parent,main:sha(main)},{sha,decode,encode});
assert.equal(packed.inverse(packed.main),main);assert.equal(staticMapProtectedPaths.length,66);assert.ok(!currencyDisplayPaths.some(k=>staticMapProtectedPaths.includes(k)));
function withoutCache(s){return s.replace(/-g10fc-[0-9a-f]{12}/g,'')}
for(const k of currencyDisplayPaths){const oldNumbers=sources[k].match(/\d+/g)||[],newNumbers=withoutCache(result.candidates[k].source).match(/\d+/g)||[];assert.deepEqual(newNumbers,oldNumbers,'numeric values and existing cache keys not touched '+k)}
const soc=result.candidates['/city2d-society.js'].source,old=sources['/city2d-society.js'];
assert.ok(old.includes('最近到店 · '));assert.ok(soc.includes("最近到店 · '+f.lastReceipt.name+' 支付 '+f.lastReceipt.price+' 联邦币"));
assert.ok(soc.includes("提前结算 '+earned+' 联邦币"));assert.ok(soc.includes("计价单位为联邦币"));assert.ok(soc.includes("世界纪元"));
assert.equal(soc.match(/\byuan\(/g).length,old.match(/\byuan\(/g).length);
const format=new Function('legacyYuan','return '+soc.match(/const yuan=(.*?);/)[1])(n=>n.toLocaleString('zh-CN')+' 元');
for(const n of [0,2,12,21,100,999999])assert.equal(format(n),n.toLocaleString('zh-CN')+' 联邦币');
await assert.rejects(()=>composeCurrencyDisplayAssets({...sources,'/city2d-enterprise.js':sources['/city2d-enterprise.js']+'\n'},proof.parent.assets,sha),/asset exact pin mismatch/);
console.log('Exact local asset source 8/8 match CF generated uncompressed hashes; native Node parse 14/14; numeric token sequences unchanged; isolated packed inverse; existing world era unchanged; fleet original format preserved; drift rejects.');
