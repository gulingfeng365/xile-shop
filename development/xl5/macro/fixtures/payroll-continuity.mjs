// Anonymous, district-scoped R849 bank replay. No actor list, balances
// or readable identifiers are written to disk. Carry the deposits actually
// read after each committed close into the next period's disposable data.
import {createHash} from 'node:crypto';
import {check,sectorKeys,sum} from '../src/calibration.mjs';
import {requireInt} from '../src/money.mjs';
import {minor} from '../src/firm-inputs.mjs';
import {accountLayout,personals} from '../src/pay-account.mjs';
import {bankPreview} from './payroll-bank.mjs';
import {quarter} from './funded-quarter.mjs';

const hash=list=>createHash('sha256').update(JSON.stringify(list.map(x=>x.digest))).digest('hex');
const total=a=>a.reduce((s,v)=>s+v,0);
export function deposits(){
  const reports=[];
  let previous=null,busy=false;
  function begin(data,flow){
    const {receipt,slots}=data;
    check(!busy&&data.verify(receipt),'unverified earnings');
    const p=personals(data,flow,previous);
    busy=true;
    async function post({period,before,after,households}){
      const columns=p.finish(),rows=[],areas=[];
      check(busy&&period.revision===receipt.month&&period.periodKey===after.periodKey&&
        flow.consumption===households.total.paid&&flow.wages===receipt.gross&&
        households.month===receipt.month&&slots.length===296,'bank scope');
      const deficits=columns.filter(q=>total(q.returned)>total(q.charges));
      check(!deficits.length,'unfunded interdistrict returns '+deficits.length);
      for(const [i,q] of columns.entries()){
        const {records,flags,rest,district}=slots[i],expected=receipt.rows[i];
        check(district===q.district&&district===expected.district&&records.length===expected.population,
          'wrong pay scope');
        const firms=sectorKeys.map(k=>{
          const id=district+'-'+k;
          return {opening:minor(before.enterprises[id].cash),gross:after.enterprises[id].xl5.receipt.wage};
        });
        const input={...q,period:period.periodKey,worldMs:period.worldMs,firms,records,flags};
        const output=await bankPreview(input,({run,balance,staff})=>{
          const {replay,...r}=run(),again=run();
          check(!replay&&again.replay&&again.net===r.net&&r.debited===expected.gross&&
            r.shifts===expected.shifts&&r.paid===expected.payees,'wage replay');
          const deposits=new Uint32Array(records.length);
          let cash=0,zero=0,off=0,offPaid=0,offEmpty=0,minClosing=Infinity,belowOne=0;
          for(let j=0;j<records.length;j++){
            if(flags[j]&1)continue;
            const b=requireInt(balance(staff(j)));
            check(b<=0xffffffff&&b===q.opening[j]-q.spend[j]+(records[j]>>>6)-q.charges[j]+q.returned[j],
              'unmatched adult balance');
            deposits[j]=b;cash+=b;zero+=Number(!b);belowOne+=Number(b<100);
            if(b<minClosing)minClosing=b;
            if(rest[j]){off++;offPaid+=Number(!!records[j]);offEmpty+=Number(!b)}
          }
          check(cash===r.closing,'posted household cash');
          areas.push(accountLayout(slots[i],deposits));
          return {district,city:expected.city,...r,zero,belowOne,minClosing,off,offPaid,offEmpty,replays:1};
        });
        rows.push(output);
        if((i+1)%20===0||i+1===slots.length)console.error(period.periodKey,i+1,'/',slots.length);
      }
      const fields=['adults','paid','unchanged','opening','closing','shifts','debited','net','charges','employers',
        'purchases','transfers','bills','recipients','zeroAtPay','zero','belowOne','off','offPaid','offEmpty','replays'];
      const rollup=list=>{
        const r=Object.fromEntries(fields.map(k=>[k,requireInt(sum(list,q=>q[k]))]));
        for(const k of ['minOpening','minClosing'])r[k]=Math.min(...list.map(q=>q[k]));
        return r;
      };
      const cities=households.cities.map(h=>{
        const r=rollup(rows.filter(q=>q.city===h.id));
        check(r.opening===h.opening&&r.closing===h.closing&&r.net+r.transfers===h.income&&
          r.purchases===h.paid&&r.charges+r.net===r.debited,'city settlement');
        return {id:h.id,...r};
      });
      const all=rollup(rows);
      check(all.opening===flow.opening[0]&&all.purchases===flow.consumption&&all.closing===flow.closing[0]&&
        all.charges===flow.deductions&&all.transfers===flow.returns&&all.debited===flow.wages&&
        all.paid===receipt.payees&&all.shifts===receipt.shifts&&all.adults===19176433&&all.employers===1184&&
        all.replays===296&&cities.length===63,'national bank reconciliation');
      reports.push({period:period.periodKey,attendance:receipt.digest,previous:previous?hash(previous.areas):null,
        digest:hash(areas),total:all,cities});
      previous={month:receipt.month,head:receipt.digest,areas};
      busy=false;
      console.error('balanced',period.periodKey,all.closing,all.zero,all.offEmpty);
    }
    return {inspect:p.inspect,check:post};
  }
  return {begin,reports};
}
export async function payrollContinuity(repo,paths){
  const bank=deposits();
  const scenario=await quarter(repo,paths,['operating'],bank);
  return {...scenario,kind:'temporary-bank-operating',method:'district R849 society_post, in-memory preview',
    posts:bank.reports};
}
if(import.meta.main)console.log(JSON.stringify(await payrollContinuity(process.argv[2],process.argv.slice(3)),null,2));
