import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {hash,readArtifact} from '../artifact.mjs';
import {territories} from '../../../../site/city2d-territories.js';
import {approved} from '../corridors/evidence.mjs';
import {compare} from './registry.mjs';

const read=p=>JSON.parse(readFileSync(p,'utf8'));
const sum=(r,f)=>r.reduce((n,v)=>n+f(v),0);
const score=(m,k)=>m['old'+k[0].toUpperCase()+k.slice(1)]-m[k];
const names=Object.fromEntries(territories.map(t=>[t.id,t.name]));
const round=x=>Math.round(x*1000)/1000;
export function evaluate(root,ledger,former){
 const registry=readArtifact(join(import.meta.dirname,'../rail-map'),approved);
 const changes=read(join(root,'proposal.json'));
 assert.deepEqual(changes.parent,approved);
 assert.deepEqual(ledger.parent,approved);
 assert.deepEqual(former.now,approved);
 const lines=new Map(ledger.rows.map(l=>[l.id,l]));
 const bids=[];
 for(const {id,items,before,after} of changes.plan){
  const old=registry.district(id),test=read(join(root,'districts',id+'.json'));
  assert.equal(hash(old),before);
  assert.equal(hash(test),after);
  const successor=new Map(items.flatMap(t=>t.members.map(k=>[k,t.id])));
  const {status,newWorks}=compare(old.metro.lines,test.metro.lines,successor);
  assert(status.every(t=>t.disposition!=='standby'));
  for(const item of items){
   const {id:line,metrics:m,members}=item;
   const changed=lines.get(members[0]);
   const keepM=sum(status.filter(t=>t.successor===line),s=>s.revenueTrackM);
   const addM=sum(newWorks.filter(t=>t.line===line),q=>q.trackM);
   assert(item.splice&&Math.abs(item.add-addM)<.001&&keepM>0);
   const raw=test.metro.lines.find(l=>l.id===line);
   assert(Math.abs(raw.lengthM+raw.returnLengthM-addM-keepM)<.01);
   const delta=score(m,'kmH'),release=score(m,'fleet');
   // Only a physical efficiency screen. No ticket demand or construction
   // payback assumed. The last field measures sensitivity, not a price.
   const efficient=delta>0&&release>=0;
   const gain=efficient?round(delta*1000/addM):null;
   bids.push({city:changed.city,district:id,line,name:raw.name,depthM:raw.depthM,
    members,prior:members.map(key=>lines.get(key).name),stops:raw.stations.length,
    changes:raw.stations.filter(s=>s.transfers?.length).length,keepM:round(keepM),addM:round(addM),
    retained:keepM/(keepM+addM),coverage:m.coverage,headway:m.headwayMs,
    kmH:round(delta),fleet:release,mean:m.mean,worst:m.worst,efficient,gain});
  }
 }
 const selected=bids.filter(t=>t.efficient);
 const summarize=q=>({count:q.length,retainedM:round(sum(q,t=>t.keepM)),extraM:round(sum(q,t=>t.addM)),
  savedKmH:round(sum(q,t=>t.kmH)),fleet:sum(q,t=>t.fleet),worst:Math.max(...q.map(t=>t.worst))});
 const summary={pin:approved,source:hash(changes),ledger:hash(ledger),former:hash(former),
  lines:ledger.totals,archive:former.totals,verified:summarize(bids),efficient:summarize(selected)};
 const areas=registry.manifest.districts.map(({id,city,state})=>({id,city,state,
   cityName:names[city],name:names[id],stateName:names[state]}));
 return {summary,bids,areas};
}
if(import.meta.main){
 const [root,ledger,former,file]=process.argv.slice(2);
 const report=evaluate(root,read(ledger),read(former));
 writeFileSync(file,JSON.stringify(report),{flag:'wx'});
 console.log(JSON.stringify(report.summary));
}
