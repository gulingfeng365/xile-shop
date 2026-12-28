// Use the actual 296 district workday loop and the existing macro wage
// calibration. Reprice only the receipt stream, not old cash or behaviour.
// A scratch array is aligned to anonymous synthetic slots and stays private.
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {withLife,monthEnd,lifePin} from './life-sample.mjs';
import {withEngine,pin} from '../src/engine.mjs';
import {calibration,check} from '../src/calibration.mjs';
import {districtRates,monthWages} from '../src/shift-wages.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
export async function replay(repo){
  const rates=await withEngine(async({source})=>districtRates(await calibration(source)));
  check(rates.size===296,'expected all districts');
  const start=performance.now(),scratch=mkdtempSync(join(tmpdir(),'xl5_macro_'));
  console.error(scratch);
  return withLife(repo,async({base,get})=>{
    const path=join(base,'national-workday.mjs');
    const before=readFileSync(path,'utf8'),marker='store.commit(d,old,next,plan);';
    check(before.split(marker).length===2,'workday hook changed');
    writeFileSync(path,before.replace(marker,marker+' options.valued(d,b,next);'));
    const {openNationalWorkday}=await get('national-workday.mjs');
    const {summarizeAudits}=await get('national-household-audit.mjs');
    const [header,...rows]=readFileSync(join(base,'national-coverage/v16-days1-30.csv'),'utf8').trimEnd().split('\n');
    const keys=header.split(',');
    const column=(i,key)=>rows[i-1].split(',')[keys.indexOf(key)];
    const output={formal:false,reference:lifePin,calibration:pin,period:'first 30 game days',unit:'cent-v2',days:[],parts:[]};
    const byDistrict=new Map();
    let total;
    function valued(d,book,state){
      if(state.report.day===1)byDistrict.set(d.district,monthWages(rates.get(d.district),d.population));
      const month=byDistrict.get(d.district),one=month.day(book,state);
      check(one.day===total.day,'mixed days');
      for(const k of ['gross','people','paidShifts','temporary'])total[k]+=one[k];
      if(one.day!==30)return;
      const records=new Uint32Array(d.population);
      const paid=month.close((i,amount,shifts)=>{
        check(amount<2**26&&shifts<=60,'sample bounds');
        records[i]=amount*64+shifts;
      });
      const part={district:d.district,city:d.city,people:d.population,...paid,sha256:hash(records)};
      check(/^[A-Z0-9-]+$/.test(part.district),'district key');
      writeFileSync(join(scratch,'xl5_macro_'+part.district+'.bin'),records,{flag:'wx',mode:0o600});
      output.parts.push(part);
    }
    const model=await openNationalWorkday(join(scratch,'xl5_macro_sim.db'),{valued});
    try{
      for(let day=1;day<=30;day++){
        total={day,gross:0,people:0,paidShifts:0,temporary:0};
        const audits=[];
        const advanced=model.advance(day,296,a=>audits.push(a));
        const audit=summarizeAudits(audits);
        const {totals,checkpoint}=model.snapshot(day);
        check(advanced===296&&audit.verifiedBefore&&audit.counts.earned===totals.earned&&
          checkpoint.headsSha256===column(day,'当日区存档摘要')&&totals.complete&&
          total.paidShifts===totals.paidShifts&&total.people===totals.worked&&total.temporary===totals.temporary,
          'original receipt mismatch on day '+day);
        output.days.push({...total,legacyMajor:totals.earned,digest:checkpoint.headsSha256});
        console.error(day,total.paidShifts,total.gross,Math.round((performance.now()-start)/1000));
      }
      check(output.days.at(-1).digest===monthEnd&&output.parts.length===296,'incomplete pay month');
      writeFileSync(join(scratch,'xl5_macro_replay.json'),JSON.stringify(output),{mode:0o600,flag:'wx'});
      return {scratch,ms:Math.round(performance.now()-start),maxRSS:process.resourceUsage().maxRSS};
    }finally{model.close()}
  });
}
if(import.meta.main)console.log(await replay(process.argv[2]));
