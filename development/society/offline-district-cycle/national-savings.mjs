// Model-only opening reserve. The C38 income bands do not attest to bank
// assets. Apply once per newly simulated household, never to a saved one.
import {readFile} from 'node:fs/promises';
import {readIncomeAggregate} from '../world63-c38-income-read-runtime.mjs';
export {initialSavings} from './national-reserve.mjs';
import {check} from './national-roster.mjs';

export async function incomeByDistrict(){
 const src=await readFile(new URL('../world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8');
 const income=await readIncomeAggregate(src);
 check(income?.households===13227834,'income-source');
 const {a,b,people,median}=income.calibration;
 let next=0;
 const bands=income.all.groups.map(g=>{
  const start=next;
  next+=g.people;
  return [start/people,next/people];
 });
 check(next===people&&people===25000000&&bands.length===6&&median===528,'invalid-national-income');
 // Public rank bounds only. No historical household or member IDs.
 const ranks={a,b,median,bands};
 return new Map(income.districts.map(r=>[r.district,{...r,ranks}]));
}
