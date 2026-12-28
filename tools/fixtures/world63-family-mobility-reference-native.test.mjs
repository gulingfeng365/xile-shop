import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {familyMobilityReferenceFragment,patchFamilyMobilityDealer} from '../world63-family-mobility-reference-packed.mjs';
const f=JSON.parse(readFileSync(new URL('./world63-family-mobility-reference-r816-proof.json',import.meta.url),'utf8'));
const plan=familyMobilityReferenceFragment();
const old=f.fragments.old,next=f.fragments.candidate;
assert.equal(patchFamilyMobilityDealer(old),next);
assert.equal(next,old+plan.insert);
const ui=(source,{owner=true,price=67422}={})=>{
 const body={children:[]},cards=[],calls=[];
 const el=(p,tag,text)=>{const n={tag,text,children:[]};p.children.push(n);return n};
 const env={world63OwnerPlay:owner,city:0,towns:['喜乐城'],rentalTerms:'原租赁规则',card:(...args)=>cards.push(args),body,el,quoteCar:i=>{calls.push(i);return {total:price}}};
 new Function('env','with(env){'+source+'\n}')(env);return {body,cards,calls}
};
test('concrete exact dealer candidate retains original card, shows collapsed aggregate only with actual matching quote',()=>{
 const b=ui(old),n=ui(next);assert.deepEqual(n.cards,b.cards);assert.deepEqual(n.calls,[1]);assert.deepEqual(b.calls,[]);assert.equal(n.body.children.length,1);const pane=n.body.children[0];assert.equal(pane.tag,'details');assert.equal(pane.children[0].tag,'summary');assert.match(pane.children[0].text,/全国家庭私家车需求参考/);const joined=pane.children.map(q=>q.text).join('\n');for(const val of ['25,000,000','13,227,834','67,422','13,240,997','城市','乡村'])assert.ok(joined.includes(val),val);assert.match(joined,/不是已登记车辆/);assert.match(joined,/不能据此判断本人买车、租车或贷款资格/);assert.match(joined,/尚未应用每户驾驶员、车位与预算上限/);
});
test('nonformal dealer lacks planning panel; changed/unknown official quote fails closed without numbers or action',()=>{
 const b=ui(old,{owner:false}),n=ui(next,{owner:false});assert.deepEqual(n,b);
 for(const price of [67423,null,undefined,0]){if(price===undefined)continue;const q=ui(next,{price});assert.equal(q.body.children[0].children.length,2);assert.match(q.body.children[0].children[1].text,/需重新校准/);assert.deepEqual(q.cards,ui(old).cards)}
});
test('calibrated reference denominators remain separate, exact national reconciliation and zero writes',()=>{
 const a=f.reference;assert.equal(a.people,25000000);assert.equal(a.households,13227834);let n=0,h=0,p=0;
 for(const key of ['urban','rural']){const x=a[key],b=a.benchmarks[key];assert.ok(Math.abs(x.zero+x.one+x.twoOrMore-x.households)<1e-6);assert.ok(Math.abs((x.one+x.twoOrMore)/x.households-b.householdsWithCar)<1e-9);assert.ok(Math.abs(x.peopleWithMultiple/x.people-b.peopleWithMultiple)<1e-9);n+=x.one+2*x.twoOrMore;h+=x.households;p+=x.people}
 assert.equal(h,a.households);assert.equal(p,a.people);assert.equal(Math.round(n),Math.round(a.scenarioExpected));assert.equal(a.writes,0);assert.equal(a.measurement,'planning-only');
});

// Recompute the public aggregate from the existing repo's original C38 proof and vehicle catalogue.
// If those source inputs change, a new snapshot and packed quote dependency pin are required.
test('recompute #990 calibration from independently pinned public source inputs',async()=>{
 const [{calibrateDemand},{default:proof}]=await Promise.all([import('../world63-family-mobility-reference-calibrate.mjs'),import('../../development/society/world63-c38-income-projection-proof.json',{with:{type:'json'}})]);
 const r=calibrateDemand(proof);assert.deepEqual(r.offset.urban.reference,f.reference.urban);assert.deepEqual(r.offset.rural.reference,f.reference.rural);assert.equal(r.scenarioExpected,f.reference.scenarioExpected);assert.equal(r.writes,0);
});
