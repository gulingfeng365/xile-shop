// Read only closed game-day aggregates. No people, holder or home rows.
import {readFileSync,realpathSync,lstatSync} from 'node:fs';
import {join,dirname,basename,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {payPeriod,withLife,quarterPin} from './life-sample.mjs';
import {check,sum} from '../src/calibration.mjs';
import {pin} from '../src/engine.mjs';

export async function shiftQuarter(repo,paths){
  check(paths.length===3&&new Set(paths).size===3,'three paid months');
  return withLife(repo,({base})=>{
    const periods=paths.map((path,i)=>{
      const period=payPeriod(i+1),root=resolve(path),file=join(root,'xl5_macro_replay.json');
      check(dirname(root)===realpathSync(tmpdir())&&/^xl5_macro_[A-Za-z0-9_-]+$/.test(basename(root))&&
        realpathSync(file)===file&&lstatSync(file).isFile(),'isolated replay');
      const q=JSON.parse(readFileSync(file,'utf8'));
      check(q.formal===false&&q.reference===period.revision&&q.calibration===pin&&q.unit==='cent-v2'&&
        q.period===period.label&&q.days.length===30&&q.parts.length===296&&
        new Set(q.parts.map(p=>p.district)).size===296,'period source');
      const [head,...lines]=readFileSync(join(base,'national-coverage',period.csv),'utf8').trimEnd().split('\n');
      const keys=head.split(',');
      let previous=period.prior;
      for(const [d,day] of q.days.entries()){
        const row=lines[d+(i===2?30:0)].split(',');
        const read=k=>row[keys.indexOf(k)];
        check(read('前日区存档摘要')===previous&&read('当日区存档摘要')===day.digest&&
          day.day===period.offset+d+1&&+read('日序')===day.day&&+read('当日核验区数')===296&&
          +read('工资')===day.legacyMajor&&+read('出勤')===day.people&&+read('获薪班次')===day.paidShifts,
          'attendance proof '+day.day);
        previous=day.digest;
      }
      const gross=sum(q.parts,p=>p.gross),shifts=sum(q.parts,p=>p.paid);
      check(gross===sum(q.days,p=>p.gross)&&shifts===sum(q.days,p=>p.paidShifts)&&previous===period.digest&&
        sum(q.parts,p=>p.people)===25000000,'period total');
      return {month:i+1,source:q.reference,head:previous,payees:sum(q.parts,p=>p.workers),gross,shifts,days:q.days};
    });
    return {formal:false,unit:'cent-v2',calibration:pin,periods,
      gross:sum(periods,r=>r.gross),shifts:sum(periods,r=>r.shifts)};
  },quarterPin);
}
if(import.meta.main)console.log(JSON.stringify(await shiftQuarter(process.argv[2],process.argv.slice(3)),null,2));
