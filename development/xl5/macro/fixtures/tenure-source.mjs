// EU-SILC percentages by tenure *and* household composition. The
// population denominator changes with the income band, not the family row.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {rawObservation} from './eurostat.mjs';
import {check} from '../src/calibration.mjs';
import {compositions} from '../src/tenure.mjs';

const map=(names,fn)=>Object.fromEntries(names.map(s=>[s,fn(s)]));
export const tables=['ilc_lvho02','ilc_lvho07c','ilc_di12'];
export const urls=map(tables,t=>'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'+
  t+'?geo=PL&sinceTimePeriod=2023&lang=EN');
export function compile(files){
  const sources={};
  const data=map(tables,id=>{
    const raw=files[id],d=JSON.parse(raw);
    check(d.label&&d.updated&&d.class==='dataset'&&d.source==='ESTAT'&&d.extension?.id===id.toUpperCase(),'unrecognised source');
    sources[id]={url:urls[id],label:d.label,updated:d.updated,sha256:createHash('sha256').update(raw).digest('hex')};
    return d;
  });
  const years=map(['2023','2024','2025'],time=>{
    const read=(id,opts)=>{
      const p=rawObservation(data[id],{freq:'A',geo:'PL',time,...opts});
      check(p>=0&&p<=100,'outside percentage scale');return p;
    };
    const gini100=read('ilc_di12',{age:'TOTAL',statinfo:'GINI_HND'});
    const overburden=map(['TOTAL','OWN_L','OWN_NL','RENT_MKT','RENT_FR'],tenure=>
      read('ilc_lvho07c',{unit:'PC',tenure}));
    const distribution=map(['TOTAL','A_60','B_60'],rskpovth=>
      map(['TOTAL','DCH','NDCH',...compositions],hhcomp=>{
        const fields=hhcomp==='TOTAL'?['TOTAL','OWN','OWN_L','OWN_NL','RENT','RENT_MKT','RENT_FR']:['TOTAL','RENT_MKT','RENT_FR'];
        const r=map(fields,tenure=>read('ilc_lvho02',{unit:'PC',rskpovth,hhcomp,tenure}));
        check(r.TOTAL>0&&r.RENT_MKT+r.RENT_FR<=r.TOTAL+.11,'tenure denominator');
        if(hhcomp==='TOTAL')check(r.TOTAL===100&&Math.abs(r.OWN+r.RENT-100)<.11&&
          Math.abs(r.OWN_L+r.OWN_NL-r.OWN)<.11&&Math.abs(r.RENT_MKT+r.RENT_FR-r.RENT)<.11,'rounding');
        return r;
      }));
    return {gini100,overburden,distribution};
  });
  return {kind:'EU-SILC',country:'PL',retrieved:'2026-12-28',unit:'percent',sources,years};
}
if(import.meta.main){
  if(process.argv[2]==='urls')for(const t of tables)console.log(t,urls[t]);
  else console.log(JSON.stringify(compile(map(tables,t=>readFileSync(process.argv[2]+t+'.json'))),null,2));
}
