// Only public aggregated annual statistics. The national expenditure
// identity and the industrial and institutional cuts have different
// release dates. Measure their revisions instead of replacing values.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {observation} from './eurostat.mjs';
import {check} from '../src/calibration.mjs';

const tables={sectoracct:'nasa_10_nf_tr',housef:'nama_10_cp18',industrycap:'nama_10_a64_p5'};
export const urls=Object.fromEntries(Object.entries(tables).map(([name,table])=>[name,
  'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'+table+
  '?geo=PL&unit=CP_MNAC&sinceTimePeriod=2023&lang=EN']));
const map=(list,fn)=>Object.fromEntries(list.map(k=>[k,fn(k)]));
const sections=['A','B-E','F','G-I','J','K','L','M_N','O-Q','R-U'];
const divisions=Array.from({length:13},(_,i)=>'CP'+String(i+1).padStart(2,'0'));
export function compile(files){
  const provenance={};
  const data=map(Object.keys(urls),key=>{
    const bytes=files[key],d=JSON.parse(bytes);
    check(typeof d.updated==='string'&&d.label&&d.class==='dataset','source metadata');
    provenance[key]={url:urls[key],title:d.label,updated:d.updated,sha256:createHash('sha256').update(bytes).digest('hex')};
    return d;
  });
  const years=map(['2023','2024','2025'],year=>{
    const read=(k,q)=>observation(data[k],'CP_MNAC',year,q);
    const part=(direct,keys,sector='S14')=>map(keys.split(' '),na_item=>read('sectoracct',{direct,na_item,sector}));
    const recv=part('RECV','B2A3G B2G B3G B5G B6G B7G B8G D1 D11 D12 D4 D42 D6 D62 D63 D7 D8');
    const paid=part('PAID','D4 D5 D6 D7 P31');
    const sectors=map(['S1','S11','S12','S13','S14','S15'],k=>part('PAID','P5G P51G',k));
    const consumption=map(['TOTAL',...divisions,'CP041','CP042','CP073','CP111'],coicop18=>read('housef',{coicop18}));
    const cap=(na_item,asset10,nace_r2='TOTAL')=>read('industrycap',{na_item,asset10,nace_r2});
    const investment={P5G:cap('P5G','N1G'),P51G:cap('P51G','N11G'),P52:cap('P52','N12G'),P53:cap('P53','N13G'),
      industry:map(sections,k=>cap('P51G','N11G',k))};
    return {recv,paid,sectors,consumption,investment};
  });
  return {kind:'Eurostat annual sector and expenditure accounts',country:'PL',retrieved:'2026-12-28',
    unit:'PLN',provenance,years};
}
if(import.meta.main){
  if(process.argv[2]==='urls')for(const [k,v] of Object.entries(urls))console.log(k,v);
  else console.log(JSON.stringify(compile(map(Object.keys(urls),k=>readFileSync(process.argv[2]+k+'.json'))),null,2));
}
