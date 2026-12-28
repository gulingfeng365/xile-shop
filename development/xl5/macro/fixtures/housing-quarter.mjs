// Read-only comparison against the three original bank replays. Personal
// vectors are checked by digest and discarded. Only counts leave the run.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {quarter} from './funded-quarter.mjs';
import {accountLayout,personals} from '../src/pay-account.mjs';
import {validateRent,rentalStress} from '../src/quarter-housing.mjs';
import {check} from '../src/calibration.mjs';
import {requireInt} from '../src/money.mjs';
import {auditQuarter} from '../src/quarter-audit.mjs';
import attendance from '../evidence/shift-quarter.json' with {type:'json'};
import posted from '../evidence/payroll-posted.json' with {type:'json'};

function confirm(data,expected,columns){
  const {slots,receipt}=data;
  const low={under100:0,paid:0,retired:0,otherAdult:0,alone:0,shared:0,childHome:0,
    without100AtHome:0,under1000:0,rest:0};
  let total=0,minimum=Infinity,adults=0;
  const areas=slots.map((s,d)=>{
    const q=columns[d],b=new Uint32Array(s.records.length);
    for(let i=0;i<s.families.length-1;i++){
      const start=s.families[i],end=s.families[i+1],a=i+s.firstHome;
      let closing=0;
      for(let j=start;j<end;j++){
        if(s.flags[j]&1)continue;
        const value=requireInt(q.opening[j]-q.spend[j]+(s.records[j]>>>6)-q.charges[j]+q.returned[j]);
        check(value<=0xffffffff,'deposit overflow');
        b[j]=value;closing+=value;adults++;
        minimum=Math.min(value,minimum);
      }
      total+=closing;
      for(let j=start;j<end;j++){
        if(s.flags[j]&1)continue;
        if(b[j]<100000)low.under1000++;
        if(b[j]>=10000)continue;
        low.under100++;
        if(s.records[j]>>>6)low.paid++;
        else if(s.flags[j]&2)low.retired++;
        else low.otherAdult++;
        if(s.rest[j])low.rest++;
        if(data.homes.kids[a])low.childHome++;
        if(end-start-data.homes.kids[a]>1)low.shared++;
        else low.alone++;
        if(closing<10000)low.without100AtHome++;
      }
    }
    return accountLayout(s,b);
  });
  const hash=createHash('sha256').update(JSON.stringify(areas.map(x=>x.digest))).digest('hex');
  check(hash===expected.digest&&total===expected.total.closing&&adults===expected.total.adults&&
    minimum===expected.total.minClosing&&low.under100===low.shared+low.alone&&
    low.under100===low.paid+low.retired+low.otherAdult,'bank receipt mismatch');
  return {low,carry:{month:receipt.month,head:receipt.digest,areas}};
}
export async function housingQuarter(repo,paths,onQuarter=null){
  const bank=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/payroll-quarter.json.gz',import.meta.url))));
  auditQuarter(bank,attendance,posted);
  const stress=rentalStress(onQuarter),results=[];
  let previous=null;
  function begin(data,flow){
    const i=results.length,e=bank.posts[i],h=bank.runs[0].months[i].homes;
    check(e.attendance===data.receipt.digest,'wrong housing period');
    const personal=personals(data,flow,previous),rent=stress.begin(data);
    function inspect(i,cash,paid,net,pension,benefit,closing,bill,quote){
      personal.inspect(i,cash,paid,net,pension,benefit,closing);
      rent.inspect(i,cash,paid,net,pension,benefit,closing,bill,quote);
    }
    function finish({households}){
      check(isDeepStrictEqual(households,h),'household cash changed');
      const {low,carry}=confirm(data,e,personal.finish());
      previous=carry;
      const r=rent.finish();
      validateRent(r,h,results.at(-1));
      results.push({...r,low,receipt:e.digest});
      console.error('verified',e.period,low,r.cumulativeIncome,r.total.afterPayShort);
    }
    return {inspect,check:finish};
  }
  const run=await quarter(repo,paths,['operating'],{begin});
  check(results.length===3&&isDeepStrictEqual(run.runs,bank.runs),'quarter comparison differs');
  return {formal:false,kind:'all-renter-budget-sensitivity',unit:bank.unit,pin:bank.pin,results};
}
if(import.meta.main)console.log(JSON.stringify(await housingQuarter(process.argv[2],process.argv.slice(3)),null,2));
