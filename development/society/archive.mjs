import {towns,shiftMs} from '../../site/city2d-jobs.js';

// Append only after a shared transaction or a clock boundary. No client
// supplies a timestamp, a counter or a requested year.
export function snapshot(s,at=s.now){
 const rows=towns.map(()=>[at,0,0,0,0,0]);
 for(const f of s.firms){
  const r=rows[f.city];
  if(!f.open||f.sealed)continue;
  r[1]++;r[2]+=f.staff.length;r[3]+=f.orders
 }
 for(const job of Object.values(s.works||{})){
  if(job.phase==='done')rows[job.city][5]++;
  else rows[job.city][4]++
 }
 const series=s.cityArchive??={};
 for(const [city,row] of rows.entries()){
  const list=series[city]??=[];
  const last=list.at(-1);
  if(last&&at<last[0])continue;
  if(last&&last[0]===at)list.pop();
  else if(last&&Math.floor(last[0]/shiftMs)===Math.floor(at/shiftMs)&&row.every((v,i)=>!i||last[i]===v))continue;
  list.push(row);
  if(list.length>72)list.shift()
 }
}
export function archives(s,focus){
 const entries=Object.entries(s.cityArchive||{});
 return Object.fromEntries(entries.filter(([id])=>!focus||focus.includes(+id)))
}
