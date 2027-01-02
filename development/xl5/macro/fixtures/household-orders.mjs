import {withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {calibration} from '../src/calibration.mjs';
import {closeAttendance} from '../src/paid-report.mjs';
import {spendingBounds} from '../src/household-orders.mjs';
import {readPaidMonth} from './paid-month.mjs';
import source from '../evidence/household-cash.json' with {type:'json'};

export async function ordersReport(repo,path){
  const data=await readPaidMonth(repo,path);
  return withEngine(async ctx=>{
    const params=await calibration(ctx.source);
    const {flow}=closeAttendance(ctx,params,data.receipt,data.verify);
    return spendingBounds(data,flow,params.cities,source);
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await ordersReport(...process.argv.slice(2)),null,2));
