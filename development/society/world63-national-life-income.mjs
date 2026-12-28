// Private merge of equivalised household incomes. Each bracket retains
// exact income, scale, household count and population; no local slot,
// job, address, bank data or national identity crosses a district boundary.
import {child,check} from './offline-district-cycle/national-roster.mjs';
import {distributionStats} from './world63-c38-income-distribution.mjs';

const nat=v=>Number.isSafeInteger(v)&&v>=0;
const scales=new Set([10,13,15,16,18,20,19,21,23,25]);
const fields=['day','people','households','periodIncome','median','mean','gini','s80s20','poverty','zeroIncomePeople'];

function credit(map,key,n,h){
 const entry=map.get(key);
 if(entry){entry[1]+=n;entry[2]+=h}
 else map.set(key,[key,n,h]);
}
const sorted=map=>[...map.values()].sort(([a],[b])=>a-b);
export function incomeBrackets(book,state){
 const {report,receipts,flags}=state;
 check(report.day%30===0&&report.incomeDays===30&&receipts.periodIncome.length===report.households,'partial-month');
 const groups=new Map();
 let minor=0;
 for(let h=0;h<report.households;h++){
  const first=book.families[h],last=book.families[h+1],size=last-first;
  let scale=10+5*(size-1);
  for(let i=first;i<last;i++)if(flags[i]&child&&(minor++*7)%18<14)scale-=2;
  credit(groups,receipts.periodIncome[h]*32+scale,size,1);
 }
 return sorted(groups);
}

// Never average district Ginis. Merge equal household budgets and
// equivalence scales before computing the nationwide Lorenz curve.
export function mergeBrackets(pool,rows,expected){
 check(Array.isArray(rows)&&rows.length>0&&rows.length<=expected.households,'missing-month-brackets');
 let households=0,population=0,amount=0,last=-1;
 for(const row of rows){
  check(Array.isArray(row)&&row.length===3,'bad-month-row');
  const [key,n,h]=row;
  check(nat(key)&&key>last&&key<32*65536&&scales.has(key%32)&&nat(n)&&nat(h)&&
   h>0&&h<=n&&n<=4*h&&n<=expected.population,'bad-month-bracket');
  const scale=key%32;
  const size=scale===10?1:scale===13||scale===15?2:[16,18,20].includes(scale)?3:4;
  check(n===size*h,'monthly-household-size');
  last=key;households+=h;population+=n;amount+=Math.floor(key/32)*h;
  credit(pool,key,n,h);
 }
 check(households===expected.households&&population===expected.population&&amount===expected.periodIncome,'income-reconciliation');
}
export const combinedBrackets=pool=>sorted(pool);

export function closeIncomeMonth(day,pool,totals,periodIncome){
 check(day%30===0&&day>0,'incomplete-income-month');
 const rows=[];
 let zeroIncomePeople=0,amount=0,households=0;
 for(const [key,people,h] of sorted(pool)){
  const cash=Math.floor(key/32);
  rows.push({income:cash*10/(key%32),people});
  households+=h;amount+=cash*h;
  if(!cash)zeroIncomePeople+=people;
 }
 const result=distributionStats(rows);
 check(result.people===totals.population&&households===totals.households&&amount===periodIncome,'national-month-scope');
 return {day,...result,households,periodIncome,zeroIncomePeople};
}

export function publishedMonth(value,day,totals){
 if(!value||value.day!==day-day%30||!value.day||value.people!==totals.population||
  value.households!==totals.households||!nat(value.periodIncome)||!value.periodIncome||
  !nat(value.zeroIncomePeople)||value.zeroIncomePeople>=value.people||
  ![value.median,value.mean,value.gini,value.poverty].every(x=>Number.isFinite(x)&&x>=0)||
  value.gini>1||value.poverty>1||value.mean<=0||
  !(value.s80s20===null?value.zeroIncomePeople>=value.people*.2:Number.isFinite(value.s80s20)&&value.s80s20>=1&&
   value.zeroIncomePeople<value.people*.2))return null;
 return Object.fromEntries(fields.map(key=>[key,value[key]]));
}
