import {test} from 'node:test';
import assert from 'node:assert/strict';
import {read,marketRent,payingRenters} from '../fixtures/tenure-report.mjs';
import {groupHomes} from '../fixtures/tenure-cells.mjs';
import {paidRentReport,coverage,rentGoal} from '../src/tenure.mjs';
import manifest from '../manifest.json' with {type:'json'};
import silc from '../fixtures/poland-silc.json' with {type:'json'};

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
test('resident target is a soft diagnostic with inclusive endpoints and no clamping',()=>{
 const r=manifest.isolatedScenario.calculationRules.renterPopulation;
 assert.equal(r.hardConstraint,false);assert.equal(r.createsTenancyOrPostsRent,false);
 assert.equal(r.minimum,rentGoal.min);assert.equal(r.maximum,rentGoal.max);
 for(const [n,s] of [[1999999,'below'],[2000000,'within'],[3500000,'within'],[3500001,'above']])
   assert.equal(coverage(n),s);
 for(const n of [-1,NaN,Infinity])assert.throws(()=>coverage(n));
});

test('reduced rent is repriced per family before counting parents and minors, not scaled from the gap',()=>{
 const a=groupHomes({cities:['c'],homes:{size:[2,2,2],kids:[1,1,1],young:[1,1,1],city:[0,0,0]},
   income:[65,65,65],expenses:[101,101,101],without:[40,40,40],initial:[5,6,36],ever:[1,1,0],
   cumulativeIncome:{people:6,median:50,below60Share:0}});
 const q=a[0].groups[1];
 assert.equal(q.people,6);assert.equal(q.shortPeople,4);assert.equal(q.halfShort,2);
 assert.equal(q.shortChildren,2);assert.equal(q.halfChildren,1);
});

test('market, paying reduced, free and remaining residents are disjoint, preserving both observed margins',()=>{
 const current=payingRenters(),base=marketRent(),legacy=base.series.at(-1).models.adjusted;
 const q=current.national,rules=manifest.isolatedScenario.calculationRules.renterPopulation;
 assert.equal(current.formal,false);assert.equal(current.unit,'people');
 assert.equal(current.share,rules.defaultPayingShareOfReducedOrFree);
 assert.equal(current.priceFraction,rules.assumedRentRelativeToMarket);
 const below=read('housing-quarter').results[2].cumulativeIncome.below60Share;
 close(q.market,25000000*(below*.061+(1-below)*.048));
 close(q.reduced+q.free,25000000*(below*.121+(1-below)*.072));
 close(q.market,legacy.renters);close(q.shortMarket,legacy.central);
 assert.equal(q.people,25000000);assert.equal(Math.round(q.paid),2235527);
 assert.equal(current.status,'within');assert.equal(current.cities.length,63);
 for(const key of Object.keys(q))close(current.cities.reduce((s,r)=>s+r[key],0),q[key]);
 for(const a of [q,...current.cities]){
   close(a.people,a.market+a.reduced+a.free+a.other);
   close(a.paid,a.market+a.reduced);close(a.shortPeople,a.shortMarket+a.shortReduced);
   assert.ok(a.shortPeople<=a.paid&&a.shortChildren<=a.shortPeople);
 }
 const ctl=payingRenters({share:0}),alt=payingRenters({share:1});
 assert.equal(ctl.status,'below');close(ctl.national.paid,q.market);
 assert.equal(ctl.national.shortReduced,0);assert.equal(alt.national.free,0);
 close(alt.national.paid,q.paid+q.free);close(alt.national.shortReduced,2*q.shortReduced);
 for(const row of current.scenarios){
   close(row.paid,q.market+row.share*(q.free+q.reduced));
   assert.equal(row.status,coverage(row.paid));
 }
});

test('mixed housing assumptions reject missing evidence and impossible household or population counts',()=>{
 const c=read('tenure-cells'),h=read('housing-quarter');
 for(const share of [false,null,-1,1.01,'0.5',NaN])assert.throws(()=>paidRentReport(c,h,silc,{share}));
 const bad=structuredClone(silc);delete bad.years['2025'].distribution.A_60.A1.RENT_FR;
 assert.throws(()=>paidRentReport(c,h,bad));
 c.cities[0].groups[0].halfShort=c.cities[0].groups[0].shortPeople+1;
 assert.throws(()=>paidRentReport(c,h,silc));
});
