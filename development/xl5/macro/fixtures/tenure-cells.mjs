// Quarter sensitivity on the identical, reconciled bank and housing sample.
// Retain a matrix of group totals only. Tenure is not an individual field.
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {housingQuarter} from './housing-quarter.mjs';
import {scale} from '../src/paid-households.mjs';
import {check} from '../src/calibration.mjs';

import {compositions} from '../src/tenure.mjs';
export function household(size,kids){
  const a=size-kids;
  check(Number.isInteger(size)&&Number.isInteger(kids)&&kids>=0&&size<=4&&a>=1,'unsupported family');
  if(a===1)return kids?1:0;
  if(a===2)return kids?kids+2:2;
  return kids?6:5;
}
function blank(){
  return {homes:0,people:0,children:0,shortHomes:0,shortPeople:0,shortChildren:0,shortCents:0,
    everPeople:0,rentOnly40:0,needed:0,zeroIncome:0,halfShort:0,halfChildren:0,halfOnly40:0};
}
export function groupHomes({cities,homes,income,expenses,without,initial,ever,cumulativeIncome}){
  const n=homes.size.length,count=compositions.length;
  check(n>0&&[income,expenses,without,initial,ever].every(a=>a.length===n),'unsupported housing sample');
  const rows=cities.map(city=>({city,groups:Array.from({length:2*count},blank)}));
  const threshold=.6*cumulativeIncome.median;
  let people=0,below=0;
  for(let i=0;i<n;i++){
    const size=homes.size[i],kids=homes.kids[i],net=income[i],amount=expenses[i],rent=amount-without[i];
    const group=household(size,kids),low=net*10/scale(size,homes.young[i])<threshold;
    const q=rows[homes.city[i]].groups[(low?count:0)+group];
    q.homes++;q.people+=size;q.children+=kids;
    const gap=amount-initial[i]-net;
    if(gap>0){q.shortHomes++;q.shortPeople+=size;q.shortChildren+=kids;q.shortCents+=gap}
    // Separate price experiment. Re-evaluate each budget before counting
    // residents. Reduced rent is half the cumulative quote, rounded to cents.
    const half=Math.round(rent/2);
    if(without[i]+half>initial[i]+net){q.halfShort+=size;q.halfChildren+=kids}
    if(net&&5*half>2*net)q.halfOnly40+=size;
    if(ever[i])q.everPeople+=size;
    if(!net)q.zeroIncome+=size;
    else if(5*rent>2*net)q.rentOnly40+=size;
    if(amount>net)q.needed+=size;
    people+=size;
    if(low)below+=size;
  }
  check(people===cumulativeIncome.people&&below/people===cumulativeIncome.below60Share,'income threshold');
  return rows;
}
export async function cells(repo,paths){
  const base=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/housing-quarter.json.gz',import.meta.url))));
  let groups;
  const replay=await housingQuarter(repo,paths,input=>{groups=groupHomes(input)});
  check(isDeepStrictEqual(replay,base)&&groups?.length===63,'different quarter');
  return {formal:false,kind:'rental-sensitivity-cells',receipt:base.results[2].receipt,
    compositions,bands:['A_60','B_60'],cities:groups};
}
if(import.meta.main)console.log(JSON.stringify(await cells(process.argv[2],process.argv.slice(3))));
