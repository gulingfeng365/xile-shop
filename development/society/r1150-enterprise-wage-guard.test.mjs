import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
import {pins,stage,stageComplete,assets} from './r1150-enterprise-wage-guard.mjs';
import {wageSinkPins as reviewed} from './r891-enterprise-wage-sink-compose.mjs';

const fixtureText=readFileSync(new URL('./r891-enterprise-wage-sink.test.mjs',import.meta.url),'utf8');
const fragments=JSON.parse(fixtureText.match(/^const fixtures=(\[.*\]);$/m)[1]);
// Code-only digests from the deployed providers. No account or ledger exports.
const fingerprints=[{"name":"pop-service-pilot-runtime.mjs","hashes":["a8f730ff267a958df09ee76e1f0d166e6301a6aa0989ed86f04e49d10744488d","df3fdf33d46a8df672871421e03c2921d09d07075b86f72561ae11d395bba28f","24aaa234632f7bb636ab4f79a8d6b953eb197a3ab99b05f6f76c4ac541b754a4","a56418b235d88c5878b8354fd4758f0b1b9c2f1b26e4b0d824b570109a3fcc0a","a422cceaf590dc6b69a5a3456bc5bf17fa13febdf628248ae015a4548b107f04","8a6eaadf626fc2e7b4dc90fc514a28f896ff99f5fa6766e82ef9732040d195d0","c510df18b9b4267b09eeb18f1c568c5dc7be8292b784962b246f1fe58c6382ea","b2c56e31428ee9927a9978523b025875856ea91a55298503393916ba19b7b7c6","e69565450b4d679c30a6d0dd1d85cfc18fd7b2b23533a1dcedd376397d3b49b7","7703f6e0c3542011980278d1ea98ed2076391dc844219b93395c3cceb485eec0","efd102871cdc02f9242378413da5565b3c6590af181207181707eced5f7937a7","72f82acfaaf94aabe858dcfe90226cacdc474762306cbca9c5773bac82130c31"]},{"name":"pop-retail-pilot-runtime.mjs","hashes":["2b9233799061cf8be05b17c3c8a9a2863a54107ddd782303386d89e3626b1008","6194c0fa40866c5e451192448b457e9bb0eb6557c53974f1151a41b47b960f0c","94bdccd2fd7abd58d2245ab4cc3aaabf5895d07429ce8b0b20edd872e3ecc534","a56418b235d88c5878b8354fd4758f0b1b9c2f1b26e4b0d824b570109a3fcc0a","c8d1402585dd7604c04c881fccc45ea45720394ccaf247fdb3a37e20c9572b81","365c3d6c066c7e869aa057b4f86375e06e23e6f84ed5fed8b8deac33535f22cf","888cfec62ff3dd3b272db9829af579490f846db1e87136197514dd21e519645b","682d35ceab52c89ee5482a21d8e2190868af0003930855b6c06841e70b78e494","010b30e3cc3b36859659af72072cab89fde3979f4e826bbe4449a66c8d4a2376","beea459241dad1acd8c39d9b039c3a0a675bc9d8c390076a802220f661abd209","de692295271904898e195b6a33499ca687a6ab668adf252059b62ab99dabdec5","d7f389962b427b5e0ab82b26e174ef4ed03678563dcd709c8b1009ce51cdae8f"]},{"name":"worker.js","hashes":["2ff63c04f5a94d0626c672b338e5ae19bdaac4e3b211128d3dd44531eab284bb","27876a5c4579e5cace7100a27638e2d4816236dcfafdce8c8dce04b65285ffa7","14bb8d3558cd843dc49ae9fb8dc291dd47c07669a1ef0ee7c01186688c31c922","12bd35c0c3c1262a6fd54b41d39d227e3ad7bcf6959985d6a1a5343100095da8","24a676c493d39c19364e71a19b31cc0d8fc9f48dae406439ad536c563dfb779e","4c64d59895f4527d7c71ec8d1cbe7917c05b6cbf3d69230e197433a8b9e22727","2f167e05893cd076acf17529bf6c243934e7cabdd9973c5577579fafa8bd829b","99e132a2edf07cc4da5632012e602a9721d1e1c3db2b0376cfd923e88b79486b","87243e84a9116ce3157fa1d24b436583786960e23af4e050d72270a695cc504f","ed94939c500e5e50927d9c174f603b9489466837d65c70257677aab7a1686601","4991e927f7c325a28ff5ce92b9ae97b638c7ec5f2030757a00edf67d0eba1b58","02790ce546540e27367559c2bbe3c8b6bcca9408b77e19eac3ef5cf9fad4b190"]}];
const sha=v=>createHash('sha256').update(v).digest('hex');
const globals={'worker.js':['fa','F2','u3','B1','d8','fm'],'pop-service-pilot-runtime.mjs':['Ks','x2','H9','r1','we','Qp'],'pop-retail-pilot-runtime.mjs':['Ys','y2','b9','q2','ge','Dm']};
for(const fixture of fragments) test(fixture.name+': checked source refuses unreceipted payment without state changes',()=>{
 const digests=[fixture.fn,...fixture.helpers.split('\n').filter(Boolean)].map(sha);
 assert.deepEqual(digests,fingerprints.find(x=>x.name===fixture.name).hashes);
 const spec=reviewed.find(x=>x.name===fixture.name);
 let fixed=fixture.fn;
 for(const [from,to] of spec.steps){assert.equal(fixed.split(from).length,2);fixed=fixed.replace(from,()=>to)}
 const [handler,sites,kinds,cities,cost,initial]=globals[fixture.name];
 const make=body=>vm.runInNewContext(fixture.helpers+'\n'+body+'\n'+handler,{
  [sites]:new Map([['SHOP',{city:0}]]),[kinds]:[{office:'license',price:10,input:1}],
  [cities]:[{id:'city'}],[cost]:48,[initial]:20});
 const source=()=>({now:1000,tick:1,treasury:0,development:{SHOP:{kind:0,phase:'open'}},enterprises:{SHOP:{owner:'owner',cash:100,price:10,stock:3,sales:0,open:true,journal:[]}},firms:[]});
 const call=(fn,state,extra={})=>fn(state,'owner',{}, {id:'SHOP',op:'payWages',amount:17,...extra},{room:'SHOP:1',x:420,y:250},(ok,msg)=>{if(!ok)throw Error(msg)});
 const beforePatch=source();call(make(fixture.fn),beforePatch);
 assert.equal(beforePatch.enterprises.SHOP.cash,83);assert.equal(beforePatch.enterprises.SHOP.pnl.wages,17);assert.match(beforePatch.enterprises.SHOP.journal[0],/发放工资/);
 const fn=make(fixed), original=source(), prior=structuredClone(original);
 for(const extra of [{},{employee:'isolated-coworker',receipt:'unchecked-client-label'},{}]){
  assert.throws(()=>call(fn,original,extra),/缺少已核验收款人和工资到账回执/);
  assert.deepEqual(original,prior);
 }
});
test('partial, wrong-source, or unknown-direction compositions do not mutate inputs',()=>{
 const x=new Map(pins.map(p=>[p.name,'unrecognized provider source']));
 for(const d of ['forward','reverse'])assert.throws(()=>stage(x,d),/baseline mismatch/);
 assert.throws(()=>stage(x,'sideways'),/unknown direction/);
 assert.throws(()=>stage(new Map([['worker.js','unrecognized']])) ,/all three/);
 assert.ok([...x.values()].every(v=>v==='unrecognized provider source'));
});

test('the current desk no longer offers the rejected owner command',()=>{
 const desk=readFileSync(new URL('../../site/city2d-enterprise.js',import.meta.url),'utf8');
 assert.doesNotMatch(desk,/['"]payWages['"]/);
 assert.match(desk,/柜台暂不支持发薪/);
 assert.match(desk,/['"]deposit['"]/);
 assert.match(desk,/['"]withdraw['"]/);
});

test('partial desk resources cannot produce a combined release candidate',()=>{
 const input=new Map(pins.map(p=>[p.name,'unknown']));
 for(const item of assets){
  assert.throws(()=>stageComplete(input),/both desk assets/);
  input.set(item.name,'unknown');
 }
 const before=[...input];
 assert.throws(()=>stageComplete(input),/baseline mismatch/);
 assert.deepEqual([...input],before);
});
