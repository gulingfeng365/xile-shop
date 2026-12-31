// A national reference and an individual forecast must start from the same
// complete C38 aggregate. This checks consistency, not a person's income.
import {GROUPS,summarizeIncomeRows} from './world63-c38-income-distribution.mjs';

const counts=['people','households','singleHouseholds','multiHouseholds'];
// The source sums millions of rows in different orders. The archived
// national totals differ by less than 0.002 in the same currency unit.
const amount=x=>Number.isFinite(x)&&x>=0;
const reconciles=(a,b)=>amount(a)&&amount(b)&&Math.abs(a-b)<0.01;
export function completeProjection(proof){
 const v=proof?.validation,scan=proof?.sourceScan;
 if(!v||!scan||scan.exit!==0||scan.population!==25000000||scan.households!==13227834||
    typeof v.sha!=='string'||!/^[0-9a-f]{64}$/.test(v.sha)||v.sha!==scan.rawSha||
    v.cityCount!==63||v.districtCount!==296)return false;
 for(const area of [v.national,v.urban,v.rural]){
  const summary=summarizeIncomeRows(area);
  if(!summary||!summary.groups.every((g,i)=>area.groups[i].name===GROUPS[i]&&amount(g.householdTotal)&&
    Number.isFinite(g.meanHousehold)&&g.meanHousehold>=0&&g.meanHousehold===area.groups[i].meanHousehold)||
    !reconciles(area.householdTotal,area.groups.reduce((sum,g)=>sum+g.householdTotal,0)))return false;
 }
 const matches=(n,u,r)=>counts.every(k=>u[k]+r[k]===n[k])&&
  reconciles(n.householdTotal,u.householdTotal+r.householdTotal);
 return matches(v.national,v.urban,v.rural)&&GROUPS.every((_,i)=>
  matches(v.national.groups[i],v.urban.groups[i],v.rural.groups[i]));
}
