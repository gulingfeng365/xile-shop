// Model-only opening reserve. The C38 income bands do not attest to bank
// assets. Apply once per newly simulated household, never to a saved one.
import {readFile} from 'node:fs/promises';
import {readIncomeAggregate} from '../world63-c38-income-read-runtime.mjs';
import {check,upper} from './national-roster.mjs';

export async function incomeByDistrict(){
 const src=await readFile(new URL('../world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8');
 const income=await readIncomeAggregate(src);
 check(income?.households===13227834,'income-source');
 return new Map(income.districts.map(r=>[r.district,r]));
}

function reserveFor(groups,field){
 let total=0;
 const amounts=[],ends=groups.map(g=>{
  total+=g[field]??0;
  amounts.push(g.households?Math.floor(g.householdTotal/g.households/10):0);
  return total;
 });
 let step=367;
 while(true){
  let a=step,b=total||1;
  while(b)[a,b]=[b,a%b];
  if(a===1)break;
  step+=2;
 }
 return {total,used:0,step,amounts,ends};
}
export function initialSavings(d,b,income){
 const pools={};
 for(const name of ['urban','rural']){
  const {groups}=income[name];
  pools[name]=[reserveFor(groups,'singleHouseholds'),reserveFor(groups,'multiHouseholds')];
 }
 const cash=new Float64Array(b.families.length-1);
 for(const [k,{home,end}] of b.places.entries()){
  const p=d.places[k],pool=pools[['main','satellite','town'].includes(p.kind)?'urban':'rural'];
  for(let h=home;h<end;h++){
   const row=pool[+(h-home>=p.sizes[0])];
   const index=(row.used++*row.step+17)%row.total;
   cash[h]=row.amounts[upper(row.ends,index)];
   if(!Number.isSafeInteger(cash[h])||cash[h]<0)throw Error('invalid-opening-savings');
  }
 }
 check(Object.values(pools).flat().every(r=>r.used===r.total),'income-household-count');
 return cash;
}
