// Isolated replay through the original society_guard / society_post triggers.
// No file, production binding, externally supplied bank or new ledger.
// One funded group per throwaway preview, one closed period per replay.
import {createHash} from 'node:crypto';
import {check,sectorKeys,sum,calibration} from '../src/calibration.mjs';
import {add,requireInt} from '../src/money.mjs';
import {minor} from '../src/firm-inputs.mjs';
import {portions} from '../src/paid-households.mjs';
import {withEngine,pin} from '../src/engine.mjs';
import {adaptEngine} from '../src/overlay.mjs';
import {closeAttendance} from '../src/paid-report.mjs';
import {readPaidMonth} from './paid-month.mjs';
import {lifePin,monthEnd} from './life-sample.mjs';

const staff=j=>'xl5_macro_p'+j;
const employer=j=>'xl5_macro_f'+j;
const withheld='xl5_macro_withheld';
const merchant='xl5_macro_sellers';
function seal(q){
  const hash=createHash('sha256');
  hash.update(JSON.stringify([q.period,q.worldMs,q.district,q.firms,q.records.length,q.pool]));
  for(const column of [q.flags,q.records,q.opening,q.charges])hash.update(column);
  if(q.spend){hash.update(q.spend);hash.update(q.returned)}
  return hash.digest('hex');
}

function transaction(db,run){
  db.exec('BEGIN IMMEDIATE');
  try{const result=run();db.exec('COMMIT');return result}
  catch(e){db.exec('ROLLBACK');throw e}
}

// The only inputs here are local simulation columns. A production writer
// would have to resolve its own authorised actor and approved work events.
export async function bankPreview(q,visit){
  const {sandbox}=await import('../../../society/preview.mjs');
  const {db}=sandbox();
  try{
    const {period,firms,worldMs,records,opening,flags,charges,spend,returned}=q;
    check(typeof period==='string'&&/^2026-0[123]$/.test(period),'payroll period');
    const request='xl5_macro_salary_'+period;
    const order='xl5_macro_expense_'+period,benefit='xl5_macro_return_'+period;
    const extended=spend!==undefined||returned!==undefined;
    if(extended)check([spend,returned].every(a=>a instanceof Uint32Array&&a.length===records.length),
      'missing expense or transfer');
    const areas=q.pool??[q.district];
    check(Array.isArray(areas)&&areas.length>0&&areas.length<=296&&areas.every(v=>typeof v==='string'&&v.length>0)&&
      new Set(areas).size===areas.length&&areas[0]===q.district,'district pool');
    check(flags instanceof Uint8Array&&records instanceof Uint32Array&&
      [opening,charges].every(v=>v instanceof Uint32Array)&&[flags,opening,charges].every(v=>v.length===records.length)&&
      records.length>0&&firms.length===4*areas.length&&requireInt(worldMs,1)>0,'payroll columns');
    const tag=seal(q);
    const user=db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')");
    const account=db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')");
    const credit=db.prepare("INSERT INTO society_receipts VALUES(?,?,?,?,1,?)");
    const find=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?');
    const balance=id=>find.get(id)?.deposit;
    const seed=(id,amount)=>{user.run(id,id);account.run(id,requireInt(amount),id)};
    let adults=0,start=0,minOpening=Infinity;
    transaction(db,()=>{
      for(const [i,f] of firms.entries())seed(employer(i),f.opening);
      seed(withheld,0);if(extended)seed(merchant,0);
      for(let i=0;i<records.length;i++){
        if(flags[i]&1){
          check(!(records[i]||opening[i]||charges[i]||spend?.[i]||returned?.[i]),'minor payroll');continue;
        }
        if(period==='2026-01')check(opening[i]>0,'empty adult account');
        seed(staff(i),opening[i]);
        start+=opening[i];minOpening=Math.min(minOpening,opening[i]);adults++;
      }
    });
    const run=()=>transaction(db,()=>{
      check(seal(q)===tag,'payroll conflict');
      const posted=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(withheld,request);
      if(posted){
        const {digest,summary}=JSON.parse(posted.command);
        check(digest===tag,'posted payroll conflict');
        return {...summary,replay:true};
      }
      let debited=0,net=0,paid=0,chargesPaid=0,shifts=0,closing=0;
      let purchases=0,transfers=0,bills=0,recipients=0,zeroAtPay=0;
      if(extended){
        for(let i=0;i<records.length;i++){
          if(flags[i]&1)continue;
          if(spend[i]){
            credit.run(staff(i),order,'{"type":"xl5_macro_expense","unit":"cent-v2"}',-spend[i],worldMs);
            purchases+=spend[i];bills++;
          }
          if(opening[i]===spend[i])zeroAtPay++;
        }
        credit.run(merchant,order,'{"type":"xl5_macro_sales","unit":"cent-v2"}',purchases,worldMs);
        check(balance(merchant)===purchases,'seller receipt');
      }
      for(const [i,f] of firms.entries()){
        const gross=requireInt(f.gross);
        credit.run(employer(i),request,'{"type":"xl5_macro_payroll","unit":"cent-v2"}',-gross,worldMs);
        check(balance(employer(i))===f.opening-gross,'firm debit');
        debited+=gross;
      }
      for(let i=0;i<records.length;i++){
        if(flags[i]&1)continue;
        const id=staff(i),gross=records[i]>>>6,count=records[i]&63,deduction=charges[i];
        if(count){
          check(!(flags[i]&2)&&count<=60&&gross>deduction,'invalid earned pay');
          const takeHome=gross-deduction;
          credit.run(id,request,JSON.stringify({type:'xl5_macro_wage',unit:'cent-v2',gross,
            shifts:count,withheld:deduction}),takeHome,worldMs);
          net+=takeHome;shifts+=count;chargesPaid+=deduction;paid++;
        }else check(!gross&&!deduction,'no time worked');
        const deposit=balance(id);
        check(deposit===opening[i]-(spend?.[i]??0)+gross-deduction,'personal deposit');
        closing+=deposit;
      }
      if(extended){
        for(let i=0;i<records.length;i++)if(returned[i])transfers+=returned[i];
        check(requireInt(transfers)<=chargesPaid,'unfunded return');
      }
      const summary={adults,paid,unchanged:adults-paid,minOpening,opening:start,closing,shifts,
        debited,net,charges:chargesPaid,employers:firms.length};
      check(add(net,chargesPaid)===debited&&add(start,net,-purchases)===closing,'unbalanced payroll');
      if(extended)Object.assign(summary,{purchases,transfers,bills,recipients:returned.reduce((n,v)=>n+Number(v>0),0),
        zeroAtPay,closing:add(closing,transfers)});
      credit.run(withheld,request,JSON.stringify({type:'xl5_macro_withholding',unit:'cent-v2',digest:tag,summary}),chargesPaid,worldMs);
      check(balance(withheld)===chargesPaid,'withholding deposit');
      if(extended){
        credit.run(withheld,benefit,'{"type":"xl5_macro_funded_returns","unit":"cent-v2"}',-transfers,worldMs);
        for(let i=0;i<records.length;i++)if(returned[i]){
          const id=staff(i);
          credit.run(id,benefit,'{"type":"xl5_macro_support","unit":"cent-v2"}',returned[i],worldMs);
          recipients++;
          check(balance(id)===opening[i]-spend[i]+(records[i]>>>6)-charges[i]+returned[i],'personal return');
        }
        check(recipients===summary.recipients&&balance(withheld)===chargesPaid-transfers,'return clearing');
      }
      const audit=db.prepare('SELECT COUNT(*) n, SUM(delta) delta FROM society_receipts').get();
      check(audit.n===paid+firms.length+1+(extended?bills+recipients+2:0)&&audit.delta===0,'bank receipts');
      db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify({xl5_macro_payroll:tag}));
      return {...summary,replay:false};
    });
    return await visit({run,db,balance,staff,employer,withheld,request,merchant,order,benefit});
  }finally{db.close()}
}

export async function payrollBank(repo,path){
  const data=await readPaidMonth(repo,path);
  const {receipt,verify,slots,homes,adultShare}=data;
  check(receipt.digest===monthEnd&&receipt.month===1,'unknown pay period');
  return withEngine(async ctx=>{
    const p=await calibration(ctx.source);
    let funds;
    const {flow,clock}=closeAttendance(ctx,p,receipt,verify,x=>{funds=x});
    const open=portions(flow.opening[0],homes.cashWeight.reduce((n,k)=>n+k,0));
    const tax=portions(flow.deductions,flow.wages);
    const rows=[];
    for(const [index,d] of receipt.rows.entries()){
      const {district,records,families,flags,firstHome}=slots[index];
      check(d.district===district&&d.population===records.length&&families.at(-1)===records.length,'district mismatch');
      const opening=new Uint32Array(records.length),charges=new Uint32Array(records.length);
      for(let h=0;h<families.length-1;h++){
        const i=firstHome+h,people=homes.size[i]-homes.kids[i],start=open.take(homes.cashWeight[i]);
        let adults=0,gross=0;
        for(let j=families[h];j<families[h+1];j++){
          if(flags[j]&1)continue;
          opening[j]=adultShare(start,people,adults++);
          const pay=records[j]>>>6;
          charges[j]=tax.take(pay);gross+=pay;
        }
        check(gross===homes.gross[i]&&people===adults,'incorrect household pay');
      }
      const firms=sectorKeys.map(k=>{
        const id=district+'-'+k;
        return {opening:minor(funds.economy.enterprises[id].cash),gross:funds.next.enterprises[id].xl5.receipt.wage};
      });
      const input={period:clock,worldMs:funds.worldMs,district,firms,flags,records,opening,charges};
      const row=await bankPreview(input,({run})=>{
        const {replay,...closed}=run(),next=run();
        check(!replay&&next.replay&&next.net===closed.net&&closed.debited===d.gross&&
          closed.paid===d.payees&&closed.shifts===d.shifts,'district payroll');
        return {district,city:d.city,...closed,replays:1};
      });
      rows.push(row);
      if((index+1)%10===0||index+1===slots.length)console.error('xl5_macro_salary',index+1,'/',slots.length);
    }
    open.close();tax.close();
    const total=Object.fromEntries(['debited','net','charges','opening','closing','adults','paid','unchanged',
      'shifts','employers','replays'].map(k=>[k,sum(rows,r=>r[k])]));
    check(total.paid===receipt.payees&&total.debited===flow.wages&&total.charges===flow.deductions&&
      total.net===total.debited-total.charges&&total.opening===flow.opening[0]&&
      total.closing===total.opening+total.net&&total.shifts===receipt.shifts&&total.employers===1184&&
      total.adults===receipt.population-homes.kids.reduce((s,k)=>s+k,0),'national payroll');
    return {formal:false,scope:'temporary society bank replay, model residents, estimated sector payers',
      unit:'cent-v2',clock,reference:lifePin,digest:receipt.digest,calibration:pin,total,rows};
  },adaptEngine);
}
if(import.meta.main)console.log(JSON.stringify(await payrollBank(...process.argv.slice(2)),null,2));
