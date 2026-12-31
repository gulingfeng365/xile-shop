// Pure national reference projection, copied narrowly from #990 original calibrated model.
// Formula and denominator semantics unchanged: no household identity or transaction.
import {completeProjection} from '../development/society/world63-family-mobility-projection.mjs';
import {GROUPS,TARGET} from '../development/society/world63-c38-income-distribution.mjs';
import {quoteCar} from '../site/city2d-fleet.js';
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const compact=quoteCar(1).total;
const logistic=x=>1/(1+Math.exp(-x));
// GUS 2024 household budget survey, chart 13 (households with a car).
// Eurostat ilc_enevt_03, PL 2025, TOTAL/TOTAL (persons in 2+ car households).
// See the handoff for the different denominators and private-use limitations.
export const benchmarks=Object.freeze({
 urban:Object.freeze({householdsWithCar:.694,peopleWithMultiple:.289,referenceTransit:.70}),
 rural:Object.freeze({householdsWithCar:.863,peopleWithMultiple:.595,referenceTransit:.25})
});

function utility(group,size,transit,income,price){
 return .20*(group-2)+.70*Math.min(3,size-1)-1.15*transit+
  .55*Math.log(Math.max(.001,income/TARGET.median)*compact/price);
}
const sum=(rows,f)=>rows.reduce((total,row)=>total+f(row),0);
function fit(target,expected){
 let low=-50,high=50;
 for(let i=0;i<55;i++){
  const mid=(low+high)/2;
  if(expected(mid)<target)low=mid;else high=mid;
 }
 if(!(Math.abs(expected(high)-target)<1e-5))throw Error('unreachable benchmark');
 return high;
}

function referenceCells(source,reference){
 const cells=[];
 if(source.groups?.length!==GROUPS.length)throw Error('C38 groups');
 for(const [group,g] of source.groups.entries()){
  if(g.name!==GROUPS[group]||![g.singleHouseholds,g.multiHouseholds,g.people,g.households].every(natural)||
    g.singleHouseholds+g.multiHouseholds!==g.households||g.people<g.singleHouseholds+2*g.multiHouseholds||
    !Number.isFinite(g.meanHousehold)||g.meanHousehold<0)throw Error('C38 cells');
  for(const single of [true,false]){
   const households=single?g.singleHouseholds:g.multiHouseholds;
   if(!households)continue;
   const people=single?households:g.people-g.singleHouseholds;
   const score=utility(group,people/households,reference.referenceTransit,g.meanHousehold,compact);
   cells.push({group,single,households,people,score});
  }
 }
 if(sum(cells,c=>c.people)!==source.people||sum(cells,c=>c.households)!==source.households)
  throw Error('C38 totals');
 return cells;
}

// Reuse the national conditional weights for each district's actual C38
// cell counts. Never refit the Polish marginal targets in each district.
export function referenceWeights(proof){
 const {offset,scenarioExpected}=calibrateDemand(proof);
 const weights={};
 for(const area of ['urban','rural']){
  const {first,second}=offset[area];
  weights[area]=referenceCells(proof.validation[area],benchmarks[area]).map(c=>{
   const any=logistic(c.score+first);
   const multiple=c.single?0:any*logistic(c.score+second);
   return {group:c.group,single:c.single,zero:1-any,one:any-multiple,multiple};
  });
 }
 return {weights,scenarioExpected};
}

function fitArea(source,reference){
 const cells=referenceCells(source,reference);
 const first=fit(reference.householdsWithCar*source.households,
  x=>sum(cells,c=>c.households*logistic(c.score+x)));
 const multi=cells.filter(c=>!c.single);
 const multiple=(c,x)=>logistic(c.score+first)*logistic(c.score+x);
 const second=fit(reference.peopleWithMultiple*source.people,x=>sum(multi,c=>c.people*multiple(c,x)));
 const twoOrMore=sum(multi,c=>c.households*multiple(c,second));
 const any=sum(cells,c=>c.households*logistic(c.score+first));
 return {first,second,reference:{
  households:source.households,people:source.people,zero:source.households-any,one:any-twoOrMore,
  twoOrMore,peopleWithMultiple:sum(multi,c=>c.people*multiple(c,second))
 }};
}

// Fit once per projection, never once per family or per partition. The
// reference counts use group means, before actual driver and parking limits.
export function calibrateDemand(proof){
 const v=proof?.validation,c=proof?.calibration;
 if(v?.ok!==true||v.national?.people!==25000000||v.national.households!==13227834||
    v.urban?.people+v.rural?.people!==v.national.people||
    v.urban?.households+v.rural?.households!==v.national.households||
    !completeProjection(proof)||!Number.isFinite(c?.gini)||Math.abs(c.gini-TARGET.gini)>.002||
    !Number.isFinite(c.s80s20)||Math.abs(c.s80s20-TARGET.s80s20)>.025||c.median!==TARGET.median)
  throw Error('C38 coverage');
 const urban=fitArea(v.urban,benchmarks.urban),rural=fitArea(v.rural,benchmarks.rural);
 const scenarioExpected=sum([urban,rural],x=>x.reference.one+2*x.reference.twoOrMore);
 return {offset:{urban,rural},scenarioExpected,writes:0};
}
