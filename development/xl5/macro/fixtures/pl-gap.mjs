import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {nationalAccounts,annualGap} from '../src/pl-national.mjs';
import reference from './poland-na.json' with {type:'json'};
import staged from '../evidence/earnings-staged.json' with {type:'json'};
import direct from '../evidence/earnings.json' with {type:'json'};
import {check} from '../src/calibration.mjs';

export function compare(){
  const observed=Object.fromEntries(Object.entries(reference.years).map(([year,data])=>[year,nationalAccounts(data)]));
  const estimates={};
  for(const group of [staged,direct]){
    check(!group.formal&&group.unit==='cent-v2','wrong scenario');
    const trial=group.trials.find(t=>t.shock==='baseline'&&t.policy!=='retain');
    estimates[trial.policy]=annualGap(observed[2025],trial,25000000);
  }
  const file=new URL('../evidence/industry-operating-decade.json.gz',import.meta.url);
  const industry=JSON.parse(gunzipSync(readFileSync(file)));
  check(!industry.formal&&industry.pin===staged.pin&&industry.seed===staged.seed&&industry.year===2025&&
    industry.unit==='cent-v2'&&industry.trial.policy==='operating','inconsistent producer scenario');
  estimates.operating=annualGap(observed[2025],industry.trial,25000000);
  return {formal:false,referenceYear:2025,unit:'PLN vs federal coins, not cents',observed,estimates};
}
if(import.meta.main)console.log(JSON.stringify(compare(),null,2));
