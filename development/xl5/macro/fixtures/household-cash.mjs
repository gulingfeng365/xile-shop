import {withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration} from '../src/calibration.mjs';
import {closeAttendance} from '../src/paid-report.mjs';
import {cashTiming} from '../src/household-cash.mjs';
import {readPaidMonth} from './paid-month.mjs';
import posted from '../evidence/payroll-posted.json' with {type:'json'};

export async function liquidityReport(repo,path){
  const data=await readPaidMonth(repo,path,{lastDuty:true});
  return withEngine(async ctx=>{
    const params=await calibration(ctx.source);
    const {flow}=closeAttendance(ctx,params,data.receipt,data.verify);
    return cashTiming(data,flow,params.cities,posted);
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await liquidityReport(...process.argv.slice(2)),null,2));
