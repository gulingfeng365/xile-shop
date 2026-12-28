// Estimate concentration if the candidate networks served retail payroll.
// Each anonymous worker has ONE simulated home bank for this experiment.
// Existing partner accounts cannot accept wages. No bank writes here.
import {bankSource,bankCoverage} from './bank-market.mjs';
import {bankNetwork} from '../src/bank-network.mjs';
import {readPaidMonth} from './paid-month.mjs';
import {check,sum,sectorKeys,calibration} from '../src/calibration.mjs';
import {portions} from '../src/paid-households.mjs';
import {withEngine} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {closeAttendance} from '../src/paid-report.mjs';
import posted from '../evidence/payroll-posted.json' with {type:'json'};

const keys=['adults','workers','opening','gross','net','charges','firms','firmGross'];
const empty=()=>Object.fromEntries(keys.map(k=>[k,0]));
const sumOf=rows=>Object.fromEntries(keys.map(k=>[k,sum(rows,r=>r[k])]));
function audit(row){
  check(keys.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0)&&row.workers<=row.adults&&
    row.gross===row.charges+row.net,'pay attribution');
  return {...row,afterPay:row.opening+row.net,netGrossFlow:row.gross-row.firmGross};
}

// Deterministic stratification, not a random bank choice in game. Each
// position on an existing office roster has the same sampling weight.
// Changes in the pay grade or attendance do not affect the choice.
function sampler(network){
  const map=new Map();
  for(const office of network.offices){
    const list=map.get(office.district)??[];
    for(let i=0;i<office.positions;i++)list.push(office.bank);
    map.set(office.district,list);
  }
  return district=>{
    const pool=map.get(district);
    check(pool?.length>0,'no banking data');
    return slot=>{
      let n=(slot+1)>>>0;
      n=Math.imul(n^(n>>>16),0x7feb352d);
      n=Math.imul(n^(n>>>15),0x846ca68b);
      return pool[((n^(n>>>16))>>>0)%pool.length];
    };
  };
}

export async function bankPayroll(repo,path){
  const network=bankNetwork(await bankSource()),choose=sampler(network);
  const {receipt,verify,homes,slots,adultShare}=await readPaidMonth(repo,path);
  check(verify(receipt)&&posted.digest===receipt.digest&&receipt.month===1,'payroll origin');
  return withEngine(async ctx=>{
    const p=await calibration(ctx.source);
    let funds;
    const {flow}=closeAttendance(ctx,p,receipt,verify,x=>{funds=x});
    const open=portions(flow.opening[0],homes.cashWeight.reduce((s,w)=>s+w,0));
    const tax=portions(flow.deductions,flow.wages);
    const byBank=new Map(network.banks.map(b=>[b.id,{id:b.id,tier:b.tier,...empty()}]));
    const byCity=new Map();
    for(const [index,d] of receipt.rows.entries()){
      const {district,firstHome,flags,records,families}=slots[index],bank=choose(district);
      const observed=posted.rows[index],city=byCity.get(d.city)??new Map();
      const bins=new Map();
      function group(key){
        if(!bins.has(key))bins.set(key,empty());
        return bins.get(key);
      }
      check(district===d.district&&observed.district===district&&observed.city===d.city,'district order');
      for(let h=0;h<families.length-1;h++){
        const i=firstHome+h,adults=homes.size[i]-homes.kids[i];
        const balance=open.take(homes.cashWeight[i]);
        let a=0;
        for(let j=families[h];j<families[h+1];j++){
          if(flags[j]&1)continue;
          const row=group(bank(j));
          row.opening+=adultShare(balance,adults,a++);
          row.adults++;
          const gross=records[j]>>>6;
          if(gross){
            const charges=tax.take(gross);
            row.workers++;row.gross+=gross;row.charges+=charges;row.net+=gross-charges;
          }
        }
        check(a===adults,'model coverage');
      }
      for(const [j,k] of sectorKeys.entries()){
        const e=funds.next.enterprises[district+'-'+k];
        const payer=group(bank(0x80000000+j));
        payer.firmGross+=e.xl5.receipt.wage;payer.firms++;
      }
      const districtTotal=audit(sumOf([...bins.values()]));
      check(districtTotal.netGrossFlow===0&&districtTotal.afterPay===observed.closing&&
        districtTotal.firmGross===observed.debited&&districtTotal.charges===observed.charges&&
        districtTotal.workers===observed.paid&&districtTotal.adults===observed.adults&&
        districtTotal.opening===observed.opening,'wages changed by bank choice');
      for(const [id,row] of bins){
        if(!city.has(id))city.set(id,{id,...empty()});
        for(const key of keys){
          byBank.get(id)[key]+=row[key];
          city.get(id)[key]+=row[key];
        }
      }
      byCity.set(d.city,city);
    }
    open.close();tax.close();
    const banks=[...byBank.values()].map(audit);
    const cities=network.cities.map(c=>{
      const rows=[...byCity.get(c.id).values()].map(audit);
      const total=audit(sumOf(rows));
      check(total.netGrossFlow===0&&rows.length===c.represented,'city coverage');
      return {id:c.id,...total,rows};
    });
    const total=audit(sumOf(banks));
    const tiers=network.totals.map(({tier})=>({tier,...audit(sumOf(banks.filter(b=>b.tier===tier)))}));
    for(const k of keys)check(sum(cities,r=>r[k])===total[k]&&sum(tiers,r=>r[k])===total[k],'aggregate mismatch');
    check(total.netGrossFlow===0&&total.gross===flow.wages&&total.charges===flow.deductions&&
      total.afterPay===posted.total.closing,'national bank totals');
    return {formal:false,kind:'synthetic-bank-share-estimate',unit:'cent-v2',period:posted.clock,
      attendance:receipt.digest,offices:bankCoverage(network).officeDigest,total,tiers,banks,cities};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await bankPayroll(...process.argv.slice(2)),null,2));
