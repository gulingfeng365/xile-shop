// Offline extraction from public Eurostat JSON-stat replies. Independent
// units for current-price PLN, people and hours. Never ingest scenario GDP.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {check} from '../src/calibration.mjs';

const source={
  gdp:['nama_10_gdp','CP_MNAC'],jobs:['nama_10_pe','THS_PER'],
  industry:['nama_10_a64','CP_MNAC'],employees:['nama_10_a64_e','THS_PER'],work:['nama_10_a64_e','THS_HW']
};
const base='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
export const urls=Object.fromEntries(Object.entries(source).map(([key,[table,unit]])=>
  [key,base+table+'?geo=PL&unit='+unit+'&sinceTimePeriod=2023&lang=EN']));
const pln=['P1','P2','B1G','D1','D11','P51C','D29X39'];
const people=['EMP_DC','SAL_DC','SELF_DC'];
const blocks=['A','B-E','F','G-I','J','K','L','M','N','O-Q','R-U'];
const items=['B1GQ','B1G','D21','D31','D21X31','D1','D11','D12','P31_S14','P31_S15','P3_S13',
  'P5G','P51G','P52_P53','P6','P7'];
export function cell(data,unit,time,na_item,nace_r2){
  return observation(data,unit,time,{na_item,...(nace_r2?{nace_r2}:{})});
}
export function observation(data,unit,time,dimensions){
  const value=rawObservation(data,{...dimensions,geo:'PL',freq:'A',unit,time});
  const raw=value*(unit==='CP_MNAC'?1e6:1000),n=Math.round(raw);
  check(Number.isSafeInteger(n)&&Math.abs(n-raw)<.001,'wrong unit');
  return n;
}
export function rawObservation(data,position){
  check(data.class==='dataset'&&data.id.length===Object.keys(position).length&&
    new Set(data.id).size===data.id.length&&data.id.length===data.size.length,'table dimensions');
  let index=0;
  for(const [j,field] of data.id.entries()){
    const k=data.dimension[field].category.index[position[field]];
    check(Number.isInteger(k)&&k>=0&&k<data.size[j],'missing '+field);
    index=index*data.size[j]+k;
  }
  const value=data.value[index];
  check(Number.isFinite(value)&&data.status?.[index]==null,'missing or flagged observation '+JSON.stringify(position));
  return value;
}
export function compile(files){
  const provenance={},data={};
  for(const [key,url] of Object.entries(urls)){
    const raw=files[key];
    const d=data[key]=JSON.parse(raw);
    provenance[key]={url,updated:d.updated,sha256:createHash('sha256').update(raw).digest('hex')};
  }
  const years={};
  for(const year of ['2023','2024','2025']){
    const pick=(key,keys,sector)=>Object.fromEntries(keys.map(item=>[item,cell(data[key],source[key][1],year,item,sector)]));
    const rows=Object.fromEntries(['TOTAL',...blocks].map(k=>[k,{...pick('industry',pln,k),
      ...pick('employees',people,k),hours:pick('work',people,k)}]));
    years[year]={...pick('gdp',items),...pick('jobs',['POP_NC','EMP_NC',...people]),rows};
  }
  return {kind:'Eurostat annual national accounts',country:'PL',retrieved:'2026-12-28',
    unit:'PLN, persons, hours',provenance,years};
}
if(import.meta.main){
  if(process.argv[2]==='urls')for(const [k,v] of Object.entries(urls))console.log(k,v);
  else{
    const files=Object.fromEntries(Object.keys(urls).map(k=>[k,readFileSync(process.argv[2]+k+'.json')]));
    console.log(JSON.stringify(compile(files),null,2));
  }
}
