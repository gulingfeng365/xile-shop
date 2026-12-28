// Aggregate the temporary, anonymous shift valuation in exactly the roster
// order used to compute it. Scratch slots and arrays never enter the report.
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {join,resolve,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {payPeriod,visitMonth} from './life-sample.mjs';
import {pin} from '../src/engine.mjs';
import {minimum} from '../src/basket.mjs';
import {check,sum,weightedMedian} from '../src/calibration.mjs';
import {shiftPay,requireInt} from '../src/money.mjs';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const n=13227834;
const histAdd=(q,value)=>q.set(value,(q.get(value)??0)+1);
const mid=m=>weightedMedian([...m],q=>q[0],q=>q[1]);
const grossPay=(bytes,index)=>bytes[index]>>>6;
function assertProvenance(report,source,period){
  check(report?.formal===false&&report.reference===period.revision&&report.calibration===pin&&
    report.unit==='cent-v2'&&report.period===period.label&&report.parts.length===296&&
    report.days.length===30&&report.days.at(-1).digest===period.digest&&
    new Set(report.days.map(x=>x.digest)).size===30,'pay origin');
  for(const [index,r] of report.days.entries()){
    check(r.day===period.offset+index+1&&/^[0-9a-f]{64}$/.test(r.digest)&&r.people>0&&r.people<=source.verified.coverage.workingAge&&
      r.paidShifts>=r.people&&r.paidShifts<=2*r.people&&requireInt(r.gross,1)&&
      requireInt(r.legacyMajor,1)&&requireInt(r.temporary)<=r.people,'daily payroll');
  }
  check(sum(report.days,d=>d.legacyMajor)===source.verified.flows.earned&&
    sum(report.days,d=>d.paidShifts)===source.totals.shifts&&
    sum(report.days,d=>d.gross)===sum(report.parts,d=>d.gross),'days do not reconcile');
}
export async function readPaidMonth(repo,path,{lastDuty=false,month=1}={}){
  const period=payPeriod(month);
  const root=resolve(path);
  check(dirname(root)===realpathSync(tmpdir())&&/^xl5_macro_[A-Za-z0-9_-]+$/.test(basename(root))&&
    lstatSync(root).isDirectory(),'private replay path');
  function local(name){
    const file=join(root,'xl5_macro_'+name);
    check(lstatSync(file).isFile(),'regular replay input only');
    return readFileSync(file);
  }
  const report=JSON.parse(local('replay.json'));
  const parts=new Map(report.parts.map(q=>[q.district,q]));
  const slots=[];
  const rows=[],seen=new Set(),fte=new Map(),earned=new Map();
  let i=0,current=null,amount=0,open=0,legacy=0;
  const homes={size:new Uint8Array(n),kids:new Uint8Array(n),older:new Uint8Array(n),young:new Uint8Array(n),
    working:new Uint8Array(n),gross:new Uint32Array(n),cashWeight:new Uint16Array(n),city:new Uint8Array(n)};
  const cities=[];
  return visitMonth(repo,join(root,'xl5_macro_sim.db'),source=>{
    assertProvenance(report,source,period);
    const verifyLast=()=>check(!current||current.slot===current.people,'incomplete family roster');
    function district(d,b,state){
      verifyLast();
      const id=d.district,part=parts.get(id),city=d.places[0].cityId;
      check(/^[A-Z0-9-]+$/.test(id)&&!seen.has(id)&&d.places.every(p=>p.cityId===city)&&
        part?.people===d.population&&part.city===d.city,'wrong pay district');
      seen.add(id);
      const raw=local(id+'.bin');
      check(raw.byteLength===4*part.people&&sha(raw)===part.sha256&&raw.byteOffset%4===0,'pay evidence');
      const records=new Uint32Array(raw.buffer,raw.byteOffset,part.people);
      let shifts=0,gross=0,payees=0,active=0;
      for(let j=0;j<records.length;j++){
        const count=records[j]&63,pay=grossPay(records,j);
        if(state.flags[j]&4)active++;
        if(!count){check(!pay,'paid without attendance');continue}
        check(!(b.flags[j]&3)&&count<=60&&pay>=Math.floor(minimum*count/44),'ineligible or under minimum');
        gross+=pay;shifts+=count;payees++;
        histAdd(fte,Math.round(pay*44/count));histAdd(earned,pay);
      }
      check(payees===part.workers&&shifts===part.paid&&gross===part.gross&&active===state.report.employedNow,'workday close');
      rows.push({district:id,city,population:d.population,active,gross,payees,shifts});
      if(!cities.includes(city))cities.push(city);
      slots.push({district:id,records,flags:b.flags,families:b.families,firstHome:i,
        ...(lastDuty?{rest:Uint8Array.from(state.events,x=>Number(!!(x&32)))}:{})});
      current={records,city:cities.indexOf(city),slot:0,people:part.people};
    }
    function home(city,size,kids,older,initialWorkers,young,opening,income,closing){
      let gross=0,workers=0;
      for(let j=0;j<size;j++){
        const pay=grossPay(current.records,current.slot++);
        gross+=pay;if(pay)workers++;
      }
      check(i<n&&gross<=0xffffffff&&opening>0&&opening<=65535&&closing>=0,'household exposure');
      homes.gross[i]=gross;homes.working[i]=workers;homes.size[i]=size;homes.kids[i]=kids;
      homes.older[i]=older;homes.young[i]=young;homes.cashWeight[i]=opening;homes.city[i]=current.city;
      i++;amount+=gross;open+=opening;legacy+=income;
    }
    function finish(){
      verifyLast();
      const totals=Object.fromEntries(['active','population','payees','shifts','gross'].map(k=>[k,sum(rows,r=>r[k])]));
      check(seen.size===296&&cities.length===63&&i===n&&amount===totals.gross&&open===source.initialWeight&&
        legacy===source.totals.income&&totals.shifts===source.totals.shifts,'pay coverage');
      const receipt={formal:false,schema:'xl5_macro_attendance_v1',unit:'cent-v2',month,sourceDays:30,
        hoursPerShift:4,shiftsPerMonth:44,digest:period.digest,...(month===1?{}:{previous:period.prior}),rows,...totals};
      const fingerprint=sha(JSON.stringify(receipt));
      const verify=r=>r===receipt&&sha(JSON.stringify(r))===fingerprint;
      return {receipt,verify,slots,adultShare:source.adultShare,days:report.days,cities,homes,statistics:{medianActual:mid(earned),medianEquivalent:mid(fte),
        minimumFullMonth:minimum,pooledFloor:shiftPay(minimum,totals.shifts)}};
    }
    return {district,home,finish};
  },month);
}
