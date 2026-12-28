// Reproducible command line run. Only local model checkpoints are accepted.
// A completed day is read back without advance, even after partial recovery.
import {writeFileSync} from 'node:fs';
import {openNationalWorkday} from './national-workday.mjs';
import {summarizeAudits} from './national-household-audit.mjs';
import {streetHtml} from './national-street.mjs';

export async function runNationalDays({file,first=1,last,html,emit=console.log}){
 if(!file||![first,last].every(n=>Number.isSafeInteger(n)&&n>=1&&n<=1000000)||last<first)
  throw RangeError('node national-run.mjs <isolated.db> <first day> <last day> [new street.html]');
 const model=await openNationalWorkday(file);
 try{
  emit(JSON.stringify(model.opening()));
  for(let day=first;day<=last;day++){
   const start=performance.now(),audits=[];
   const advanced=model.advance(day,296,r=>audits.push(r));
   const {totals,places,reports,checkpoint}=model.snapshot(day);
   if(!totals.complete||advanced!==audits.length)throw Error('incomplete-day');
   // A restarted day can only reconstruct old opening balances for
   // districts whose previous state has already been replaced.
   const checks=advanced===296?summarizeAudits(audits):model.audit(day);
   const {counts,verifiedBefore,verifiedReturnOrder}=checks;
   if(counts.people!==totals.population||counts.earned!==totals.earned||counts.households!==totals.households||
    counts.employed!==totals.employedNow||counts.hungry!==totals.hungry||counts.spent!==totals.spent||
    counts.districts!==totals.districts||counts.units!==totals.units||counts.retailSupport!==totals.retailSupport)throw Error('day-mismatch');
   const breakdown=Object.fromEntries(Object.entries(counts).filter(([k])=>k.startsWith('long')));
   const audit={allAccounts:true,verifiedBefore,verifiedReturnOrder,advanced,openingBalancesCompared:audits.filter(r=>r.verifiedBefore).length};
   const policy=reports.every(r=>r.policy===reports[0].policy)?reports[0].policy??null:null;
   emit(JSON.stringify({...totals,...breakdown,policy,...checkpoint,audit,ms:Math.round(performance.now()-start),
    rss:Math.round(process.memoryUsage.rss()/1e6)}));
   if(day===last&&html)writeFileSync(html,streetHtml(places),{flag:'wx'});
  }
 }finally{model.close()}
}
if(import.meta.main){
 const [file,first,last,html]=process.argv.slice(2);
 await runNationalDays({file,first:Number(first),last:Number(last),html});
}
