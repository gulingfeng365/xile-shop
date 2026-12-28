// Anonymous, district-scoped R849 bank replay. No actor list, balances
// or readable identifiers are written to disk. Carry the deposits actually
// read after each committed close into the next period's disposable data.
import {createHash} from 'node:crypto';
import {check,sectorKeys,sum} from '../src/calibration.mjs';
import {requireInt} from '../src/money.mjs';
import {minor} from '../src/firm-inputs.mjs';
import {accountLayout,personals} from '../src/pay-account.mjs';
import {bankPreview} from './payroll-bank.mjs';
import {pools,combine} from './pool.mjs';
import {quarter} from './funded-quarter.mjs';

const hash=list=>createHash('sha256').update(JSON.stringify(list.map(x=>x.digest))).digest('hex');
function postedDistrict(slot,q,expected,offset,balance,staff){
 const {records,rest,flags,district}=slot;
 const deposits=new Uint32Array(records.length);
 const r={district,city:expected.city,adults:0,paid:0,unchanged:0,opening:0,closing:0,shifts:0,debited:0,
  net:0,charges:0,employers:4,purchases:0,transfers:0,bills:0,recipients:0,zeroAtPay:0,zero:0,belowOne:0,
  minClosing:Infinity,minOpening:Infinity,off:0,offPaid:0,offEmpty:0,replays:1};
 for(let j=0;j<records.length;j++){
  if(flags[j]&1)continue;
  const gross=records[j]>>>6,b=requireInt(balance(staff(offset+j)));
  check(b<=0xffffffff&&b===q.opening[j]-q.spend[j]+gross-q.charges[j]+q.returned[j],'unmatched adult balance');
  deposits[j]=b;
  r.opening+=q.opening[j];r.purchases+=q.spend[j];r.debited+=gross;r.charges+=q.charges[j];
  r.transfers+=q.returned[j];r.bills+=Number(!!q.spend[j]);r.recipients+=Number(!!q.returned[j]);
  r.net+=gross-q.charges[j];r.shifts+=records[j]&63;r.adults++;r.paid+=Number(!!gross);
  r.zeroAtPay+=Number(q.opening[j]===q.spend[j]);r.unchanged+=Number(!gross);
  r.closing+=b;r.zero+=Number(!b);r.belowOne+=Number(b<100);
  r.minClosing=Math.min(r.minClosing,b);r.minOpening=Math.min(r.minOpening,q.opening[j]);
  if(rest[j]){r.off++;r.offPaid+=Number(!!records[j]);r.offEmpty+=Number(!b)}
 }
 check(r.debited===expected.gross&&r.paid===expected.payees&&r.shifts===expected.shifts&&
  r.opening-r.purchases+r.net+r.transfers===r.closing,'district cash');
 return {row:r,area:accountLayout(slot,deposits)};
}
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
      const {lists,shortDistricts,shared}=pools(columns);
      let completed=0;
      for(const list of lists){
        const members=list.map(i=>{
          const q=columns[i],{records,flags,district}=slots[i],expected=receipt.rows[i];
          check(district===q.district&&district===expected.district&&records.length===expected.population,'wrong pay scope');
          const firms=sectorKeys.map(k=>{
            const id=district+'-'+k;
            return {opening:minor(before.enterprises[id].cash),gross:after.enterprises[id].xl5.receipt.wage};
          });
          check(sum(firms,e=>e.gross)===expected.gross,'regional payers');
          return {...q,period:period.periodKey,worldMs:period.worldMs,firms,records,flags};
        });
        const input=list.length===1?members[0]:combine(members);
        await bankPreview(input,({run,balance,staff})=>{
          const {replay,...r}=run(),again=run();
          check(!replay&&again.replay&&again.net===r.net,'wage replay');
          let offset=0;
          for(const i of list){
            const {row,area}=postedDistrict(slots[i],columns[i],receipt.rows[i],offset,balance,staff);
            rows[i]=row;areas[i]=area;offset+=slots[i].records.length;
          }
          check(offset===input.records.length,'clearing slots');
          for(const k of Object.keys(r)){
            const value=k==='minOpening'?Math.min(...list.map(i=>rows[i][k])):sum(list,i=>rows[i][k]);
            check(value===r[k],'pool cash '+k);
          }
        });
        completed+=list.length;
        if(completed%20===0||completed===slots.length)console.error(period.periodKey,completed,'/',slots.length);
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
        digest:hash(areas),batches:lists.length,shortDistricts,shared,total:all,cities});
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
