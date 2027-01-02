// Connect the proposed names to actual workplace keys. An employee's
// workplace does not determine where the employee receives a salary.
import {resolve,dirname,basename,join} from 'node:path';
import {lstatSync,realpathSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {bankSource,bankCoverage} from './bank-market.mjs';
import {bankNetwork} from '../src/bank-network.mjs';
import {withLife,personalPin,lifePin,monthEnd} from './life-sample.mjs';
import {check} from '../src/calibration.mjs';

const fields=['offices','opening','positions','appointed','worked','cover','rest','absent','shifts','idle'];
const zero=()=>Object.fromEntries(fields.map(k=>[k,0]));
function add(row,data){for(const k of fields)row[k]+=data[k]}

// Independently read one day's occupied and relief slots. Pay is checked
// in the original units and is never added to the PLN scenario.
export function staffDay(d,book,state,source,byId){
  const {holders,relief,payroll}=state.careers;
  const {flags,events,report}=state;
  const employed=4,worked=8,second=16,rest=32;
  const row=book.rows[3],start=book.firstUnit[3],units=new Map(),seen=new Set();
  check(report.day===30&&report.district===d.district&&row.id===d.district&&
    book.capacity===holders.length&&relief.length===holders.length,'wrong employment file');
  for(let i=0;i<row.units;i++){
    const firm=source.establishment(row.key,i),office=byId.get(firm.id);
    if(firm.form!=='银行'){check(!office,'non-bank employer');continue}
    check(office?.district===d.district&&office.positions===book.seats[i+start]&&
      office.staff===book.staff[i+start]&&!units.has(i+start),'unmatched bank employer');
    units.set(i+start,{office,firm,bill:0,ranks:0,counts:{...zero(),offices:1,
      positions:office.positions,opening:office.staff}});
  }
  for(let r=0;r<holders.length;r++){
    const group=units.get(book.unit[r]);
    if(!group)continue;
    check(book.sector[r]===3,'mixed occupation');
    group.ranks++;
    const q=group.counts,h=holders[r]-1;
    if(h<0){check(!relief[r],'substitute for vacant role');continue}
    check((flags[h]&employed)&&!seen.has(h),'duplicated occupant');
    seen.add(h);q.appointed++;
    const off=events[h]&rest;
    if(off){check(!(flags[h]&worked),'paid rest shift');q.rest++}
    const j=(relief[r]||holders[r])-1;
    if(relief[r]){
      check(off&&(flags[j]&worked)&&!(flags[j]&employed)&&!seen.has(j),'wrong cover shift');
      seen.add(j);q.cover++;
    }
    if(!(flags[j]&worked)){
      if(!off){check(events[j]&(64|128),'unexplained absence');q.absent++}
      continue;
    }
    const shifts=events[j]&second?2:1;
    q.worked++;q.shifts+=shifts;
    group.bill+=source.jobAt(group.firm,book.role[r]).pay*shifts;
  }
  for(const [i,{bill,ranks,counts:q}] of units){
    check(q.positions===ranks&&q.appointed<=q.positions&&q.cover<=q.rest&&
      q.appointed+q.cover===q.worked+q.rest+q.absent&&bill===payroll[i],'bank attendance or pay mismatch');
    q.idle=Number(!q.worked);
  }
  return units;
}

export async function workforce(repo,file,personal=true){
  const path=resolve(file),pin=personal?personalPin:lifePin;
  check(realpathSync(path)===path&&lstatSync(path).isFile()&&dirname(dirname(path))===realpathSync(tmpdir())&&
    /^(national1[67]-|xl5_macro_)[a-zA-Z0-9_-]+$/.test(basename(dirname(path))),'isolated day only');
  const network=bankNetwork(await bankSource());
  const byId=new Map(network.offices.map(o=>[o.id,o]));
  return withLife(repo,async({base,get})=>{
    const {markets,establishment}=await get('../../../site/city2d-employment.js');
    const {industries,jobAt}=await get('../../../site/city2d-jobs.js');
    const {nationalLayout}=await get('national-layout.mjs');
    const {openingRoster}=await get('national-roster.mjs');
    const {censusStore}=await get('national-store.mjs');
    const proof=JSON.parse(readFileSync(join(base,'national-coverage/v'+(personal?17:16)+'-month-30.json'),'utf8'));
    const layout=await nationalLayout(),store=censusStore(path,layout,markets,industries,{readOnly:true});
    try{
      const revision=store.revision(),{reports,checkpoint}=store.reports(30);
      check(!store.legacyRoles&&reports.length===296&&checkpoint.headsSha256===proof.headsSha256&&
        (personal||checkpoint.headsSha256===monthEnd)&&proof.verifiedBeforeDays===30,'month proof mismatch');
      const used=new Set(),bins=new Map(),cities=new Map(),total=zero();
      for(const d of layout){
        const book=openingRoster(d),state=store.read(d,book);
        check(state?.report?.policy===proof.policy,'policy mismatch');
        const units=staffDay(d,book,state,{establishment,jobAt},byId);
        for(const {office:o,counts} of units.values()){
          check(!used.has(o.id),'duplicate bank unit');used.add(o.id);
          const local=cities.get(o.city)??new Map(),b=o.bank;
          if(!local.has(b))local.set(b,{id:b,...zero()});
          if(!bins.has(b))bins.set(b,{id:b,...zero()});
          add(local.get(b),counts);add(bins.get(b),counts);add(total,counts);
          cities.set(o.city,local);
        }
      }
      check(used.size===byId.size&&bins.size===network.banks.length&&cities.size===63&&
        store.revision()===revision,'incomplete bank coverage');
      const tiers=network.totals.map(({tier})=>{
        const t={tier,...zero()};
        for(const b of network.banks)if(b.tier===tier)add(t,bins.get(b.id));
        return t;
      });
      return {formal:false,kind:'candidate-branches-with-model-attendance',day:30,source:pin,
        headsSha256:checkpoint.headsSha256,offices:bankCoverage(network).officeDigest,total,tiers,
        banks:[...bins.values()],cities:[...cities].map(([id,rows])=>({id,rows:[...rows.values()]}))};
    }finally{store.close()}
  },pin);
}
if(import.meta.main){
  const [repo,file,old]=process.argv.slice(2);
  const report=await workforce(repo,file);
  if(old){
    const prior=await workforce(repo,old,false);
    for(const k of ['total','tiers','banks','cities'])check(JSON.stringify(report[k])===JSON.stringify(prior[k]),
      'staff changed after individual attribution');
    report.comparison={source:prior.source,headsSha256:prior.headsSha256,identical:true};
  }
  console.log(JSON.stringify(report,null,2));
}
