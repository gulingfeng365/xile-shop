// Offline comparison only. Assemble the reviewed simulation reader without
// importing a server, a live DB or any named-person data. No samples leave
// this process. Only aggregate diagnostics are written by the caller.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,lstatSync,rmSync,realpathSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {check,sum} from '../src/calibration.mjs';

export const lifePin='e2079f301b1678af46aedee978b15cb51c2a7fe7';
export const monthEnd='3e838a3277af64df1b42a0f0183271848ceb3a0e234ca86c3ed6de71662e832a';
export const quarterPin='42f117b00c918ee67505f3d7f9f4827f25e78ea7';
const heads=['',monthEnd,'a4dfeb0ecf27ab6eb9ee521e2c9f95c3b97527262b52b2f6292cef99d8a24f8f',
  'bba16aa86d67f08e06f9e066fd2fdfb60806c8b0ef32785b21850f07901c0b92'];
export function payPeriod(month){
  check(Number.isInteger(month)&&month>0&&month<heads.length,'unsupported receipt window');
  return {month,offset:(month-1)*30,end:month*30,digest:heads[month],prior:heads[month-1],
    revision:month===1?lifePin:quarterPin,
    csv:month===1?'v16-days1-30.csv':'v16-days31-90.csv',
    label:month===1?'first 30 game days':'game days '+((month-1)*30+1)+'-'+(month*30)};
}
const folder='development/society/offline-district-cycle/';
const policy='c38-local-day-v16';
function daily(file,period){
  const [header,...source]=readFileSync(file,'utf8').trimEnd().split(/\r?\n/);
  const names=header.split(',');
  const start=period.month===3?30:0,days=source.slice(start,start+30);
  let last=null;
  check(days.length===30,'missing life days');
  const rows=days.map((line,i)=>{
    const values=line.split(',');
    const r=Object.fromEntries(names.map((name,k)=>[name,values[k]]));
    check(values.length===names.length&&r.核账规则===policy&&+r.日序===i+1+period.offset&&
      +r.人口===25000000&&+r.当日核验区数===296&&+r.期初逐户比对区数===296&&
      r.前日区存档摘要===(last?.当日区存档摘要??period.prior)&&(!last||r.家庭期初余额===last.家庭期末余额)&&
      +r.家庭净消费===+r.零售包货款 + +r.餐食及生鲜原价-r.实际减免&&
      +r.家庭期初余额 + +r.工资 + +r.居民返还===+r.家庭期末余额 + +r.家庭净消费&&
      +r.养老金 + +r.收入补助===+r.缴费,'daily life receipts');
    last=r;
    return r;
  });
  check(last.当日区存档摘要===period.digest,'unexpected closing day');
  const total=name=>sum(rows,r=>Number(r[name]));
  return {shifts:total('获薪班次'),opening:+rows[0].家庭期初余额,closing:+last.家庭期末余额,income:total('工资')+total('居民返还'),
    expense:total('家庭净消费'),packs:total('零售包货款'),services:total('餐食及生鲜原价'),discount:total('实际减免'),
    zeroMealPersonDays:total('零餐人数'),missingPortions:total('缺餐份'),shortage:total('缺货份'),
    atWork:total('工作餐份'),atSchool:total('学校餐份'),cooked:total('自炊份'),restaurant:total('堂食份'),
    delivery:total('外卖份'),community:total('社区餐份')};
}

export function isolatedSnapshot(file){
  const absolute=resolve(file);
  check(realpathSync(absolute)===absolute&&lstatSync(absolute).isFile()&&
    dirname(dirname(absolute))===realpathSync(tmpdir())&&
    /^(?:national16-|xl5_macro_)[a-zA-Z0-9_-]+$/.test(dirname(absolute).split('/').at(-1)),'isolated month only');
  return absolute;
}

export async function visitMonth(repo,file,visitor,month=1){
  const period=payPeriod(month);
  check(process.env.CITY_NATIONAL==='1'&&repo&&file,'use CITY_NATIONAL=1, a local #1316 repository and a sandbox checkpoint');
  const absolute=isolatedSnapshot(file);
  return withLife(repo,async({get,base})=>{
    const {markets}=await get('../../../site/city2d-employment.js');
    const {industries}=await get('../../../site/city2d-jobs.js');
    const {nationalLayout}=await get('national-layout.mjs');
    const {openingRoster,child,senior,employedFlag}=await get('national-roster.mjs');
    const {incomeByDistrict,initialSavings}=await get('national-savings.mjs');
    const {adultShare}=await get('national-wallets.mjs');
    const {censusStore}=await get('national-store.mjs');
    const verified=JSON.parse(readFileSync(join(base,'national-coverage/v16-month-'+period.end+'.json'),'utf8'));
    const totals=daily(join(base,'national-coverage',period.csv),period);
    check(verified.formal===false&&verified.headsSha256===period.digest&&(!period.offset||verified.openingHeadsSha256===period.prior)&&verified.policy===policy&&
      verified.national.periodIncome===totals.income,'life provenance');
    const layout=await nationalLayout(),income=await incomeByDistrict();
    const store=censusStore(absolute,layout,markets,industries,{readOnly:true});
    try{
      const revision=store.revision();
      const {reports,checkpoint}=store.reports(period.end);
      check(!store.legacyRoles&&reports.length===296&&checkpoint.headsSha256===period.digest&&
        checkpoint.previousHeadsSha256===verified.previousHeadsSha256,'life checkpoint mismatch');
      const weights=new Map();
      for(const r of reports)weights.set(r.city,(weights.get(r.city)??0)+r.periodIncome);
      // The initial weights are immutable household characteristics.
      // They must not be treated as fresh opening funds in months 2/3.
      const initialWeight=month===1?totals.opening:
        daily(join(base,'national-coverage/v16-days1-30.csv'),payPeriod(1)).opening;
      const audit=visitor({weights,totals,verified,adultShare,initialWeight});
      const hash=createHash('sha256');
      for(const d of layout){
        const book=openingRoster(d);
        const opening=initialSavings(d,book,income.get(d.district));
        const state=store.read(d,book),r=state.report;
        hash.update(state.digest);
        check(r.policy===policy&&r.day===period.end&&r.incomeDays===30&&r.city===d.city&&r.district===d.district&&
          r.population===d.population&&r.households===opening.length&&r.households===state.cash.length&&
          state.receipts.periodIncome.length===r.households,'life household columns');
        audit.district?.(d,book,state);
        const {families,flags}=book;
        let value=0,minor=0,closing=0;
        for(let h=0;h<opening.length;h++){
          const first=families[h],end=families[h+1],people=end-first;
          let children=0,elders=0,earners=0,young=0;
          for(let i=first;i<end;i++){
            const mask=flags[i];
            if(mask&child){children++;if((minor++*7)%18<14)young++}
            else if(mask&senior)elders++;
            else if(mask&employedFlag)earners++;
          }
          const money=state.receipts.periodIncome[h],cash=state.cash[h];
          value+=money;closing+=cash;
          audit.home(d.city,people,children,elders,earners,young,opening[h],money,cash);
        }
        check(value===r.periodIncome&&minor===r.minor&&closing===r.cash,'district closing');
      }
      check(hash.digest('hex')===period.digest&&revision===store.revision(),'life snapshot changed');
      return audit.finish();
    }finally{store.close()}
  },period.revision);
}

export const personalPin='1614af173acf9651f76a3a12e94f6f4092f270df';
export async function withLife(repo,run,revision=lifePin){
  check(revision===lifePin||revision===personalPin||revision===quarterPin,'unknown life revision');
  check(process.env.CITY_NATIONAL==='1'&&repo,'use CITY_NATIONAL=1 and local #1316 objects');
  const dir=mkdtempSync(join(tmpdir(),'xl5_macro_'));
  try{
    // Only the dependency trees already present in a sparse checkout.
    const git=(args,input)=>execFileSync('git',['--no-replace-objects','-C',resolve(repo),...args],{
      input,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},maxBuffer:96*1024*1024});
    const files=git(['ls-tree','-r',revision,'--','development/society','site','design/world']).toString().split('\n')
      .map(line=>line.match(/^100(?:644|755) blob ([a-f0-9]{40})\t((?:site\/[A-Za-z0-9._-]+\.(?:m?js|json)|design\/world\/[a-zA-Z0-9._-]+\.json|development\/society\/[a-zA-Z0-9._\/-]+\.(?:mjs|json|gz.b64|csv)))$/))
      .filter(m=>m&&!m[2].includes('..')&&!m[2].endsWith('.test.mjs'));
    const blobs=git(['cat-file','--batch'],files.map(m=>m[1]+'\n').join(''));
    let index=0;
    for(const [,object,file] of files){
      const newline=blobs.indexOf(10,index);
      const [id,type,size]=blobs.toString('ascii',index,newline).split(' ');
      check(id===object&&type==='blob'&&Number.isSafeInteger(+size),'missing local #1316 dependency '+file);
      const target=join(dir,file);
      mkdirSync(dirname(target),{recursive:true});
      index=newline+1;
      writeFileSync(target,blobs.subarray(index,index+Number(size)));
      index+=Number(size)+1;
    }
    check(index===blobs.length,'life source assembly');
    const base=join(dir,folder);
    const get=name=>import(pathToFileURL(join(base,name)));
    return await run({dir,base,get});
  }finally{rmSync(dir,{recursive:true,force:true})}
}
