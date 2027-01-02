import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupHomes,household} from '../fixtures/tenure-cells.mjs';
import {intersection,marketRate,validateCells,tenureReport} from '../src/tenure.mjs';
import {read,marketRent} from '../fixtures/tenure-report.mjs';
import {urls} from '../fixtures/tenure-source.mjs';
import {rawObservation} from '../fixtures/eurostat.mjs';
import silc from '../fixtures/poland-silc.json' with {type:'json'};

test('SILC reads unflagged cells only, preserves the risk denominator and reports percentages once',()=>{
 for(const [k,r] of Object.entries(silc.sources)){
   assert.equal(r.url,urls[k]);assert.match(r.sha256,/^[a-f0-9]{64}$/);
   assert.ok(r.label&&r.updated);
 }
 const d={class:'dataset',id:['time','geo'],size:[2,1],
   dimension:{geo:{category:{index:{PL:0}}},time:{category:{index:{2025:1,2024:0}}}},
   value:{0:1,1:3},status:{0:'n'}};
 assert.equal(rawObservation(d,{geo:'PL',time:2025}),3);
 assert.throws(()=>rawObservation(d,{geo:'PL',time:2024}));
 assert.throws(()=>rawObservation(d,{geo:'DE',time:2025}));
 const {gini100,distribution:p,overburden}=silc.years['2025'];
 assert.equal(gini100,24.9);assert.equal(overburden.RENT_MKT,14.4);
 assert.equal(marketRate(p,'TOTAL','TOTAL'),.05);
 assert.equal(marketRate(p,'B_60','A1_DCH'),1.2/3.3);
 for(const q of [undefined,{TOTAL:0,RENT_MKT:0},{TOTAL:1,RENT_MKT:1.01},{TOTAL:1}]){
   assert.throws(()=>marketRate({TOTAL:{A1:q}},'TOTAL','A1'));
 }
 assert.deepEqual(intersection(100,60,.5),{renters:50,lower:10,central:30,upper:50});
 assert.throws(()=>intersection(20,21,.5));
 assert.throws(()=>intersection(20,1,-1));
});

test('count people once by equivalent income and household structure, including exact threshold and unpaid children',()=>{
 assert.deepEqual([[1,0],[2,1],[2,0],[3,1],[4,2],[3,0],[4,1]].map(([n,k])=>household(n,k)),[0,1,2,3,4,5,6]);
 assert.throws(()=>household(4,4));assert.throws(()=>household(5,2));
 const input={cities:['x'],homes:{size:[1,2,2],kids:[0,1,0],young:[0,1,0],city:[0,0,0]},
   income:[60,65,0],expenses:[60,80,80],without:[36,53,20],initial:[0,4,10],ever:[1,1,1],
   cumulativeIncome:{people:5,median:100,below60Share:4/5}};
 const [row]=groupHomes(input);
 const g=row.groups;
 assert.equal(g[0].homes,1);assert.equal(g[0].rentOnly40,0);
 assert.equal(g[8].homes,1);assert.equal(g[8].people,2);assert.equal(g[8].shortPeople,2);
 assert.equal(g[8].shortChildren,1);assert.equal(g[8].shortCents,11);assert.equal(g[8].rentOnly40,2);
 assert.equal(g[9].zeroIncome,2);assert.equal(g[9].rentOnly40,0);
 assert.throws(()=>groupHomes({...input,cumulativeIncome:{people:4,median:100,below60Share:4/5}}));
});

test('all cities reconcile to checked quarterly budgets before applying any market-tenure assumption',()=>{
 const c=read('tenure-cells'),h=read('housing-quarter');
 const report=marketRent(),latest=report.series.at(-1);
 assert.equal(validateCells(c,h).length,14);
 assert.equal(Math.round(latest.models.adjusted.central),17805);
 assert.equal(Math.round(latest.models.adjusted.renters),1246983);
 assert.equal(report.unit,'people');assert.equal(report.formal,false);assert.equal(report.cities.length,63);
 assert.equal(report.allRented.people,25000000);
 assert.ok(Math.abs(latest.source.gini-.249)<1e-12);
 assert.equal(latest.models.national.renters,1250000);
 assert.ok(Math.abs(latest.models.national.central-.05*report.allRented.short)<1e-6);
 assert.equal(report.series.length,3);
 assert.ok(report.cityBounds.upper<latest.models.adjusted.upper);
 assert.ok(report.cityBounds.lower<=latest.models.adjusted.central);
 assert.ok(report.cityBounds.upper>=latest.models.adjusted.central);
 for(const r of report.series)for(const model of Object.values(r.models)){
   assert.ok(model.central<=model.earlier&&model.lower<=model.central&&model.central<=model.upper);
   assert.ok(model.upper<=report.allRented.short&&model.renters<=model.people);
 }
 assert.ok(latest.models.composition.central!==latest.models.national.central);
 const odds=p=>p/(1-p);
 for(const r of report.series){
   const {distribution:d}=silc.years[r.year];
   assert.ok(Math.abs(r.models.adjusted.renters-r.models.income.renters)<1e-5);
   for(const [j,band] of c.bands.entries()){
     const before=c.compositions.map(s=>marketRate(d,band,s)),after=r.rates.slice(7*j,7*j+7);
     const factor=odds(after[0])/odds(before[0]);
     for(const [i,p] of before.entries())assert.ok(Math.abs(odds(after[i])-factor*odds(p))<1e-10);
   }
 }
 for(const edit of [x=>x.receipt='123',x=>x.bands.reverse(),x=>x.formal=true,
  x=>x.compositions.reverse(),x=>x.cities[1].city=x.cities[0].city,
  x=>x.cities[0].groups[0].people++,x=>x.cities[0].groups[0].shortCents++,
  x=>x.cities[0].groups[0].everPeople=-1]){
   const bad=structuredClone(c);edit(bad);assert.throws(()=>tenureReport(bad,h,silc));
 }
 assert.throws(()=>tenureReport(c,h,{...silc,unit:'fraction'}));
 assert.doesNotMatch(JSON.stringify(report),/"(address|actor|staff|userId|slots|records|deposit|balance|houseId)":/);
});
