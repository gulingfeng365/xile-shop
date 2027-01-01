// CITY_NATIONAL=1 node links/bus-build.mjs OUTPUT_ROOT [first] [end]
// The job writes to a detached review directory. No map mutation, network,
// player state or simulated boarding is needed. Only completely verified
// coupled services are emitted. A prior completed row is content-checked.
import {mkdirSync,readFileSync,writeFileSync,appendFileSync,existsSync,renameSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {silverGroup} from './bus.mjs';
import {releasedRegionalGroups,surveyRegionalGroup,auditBusMotion} from './bus-survey.mjs';

const [out,first='0',end='1809']=process.argv.slice(2);
if(!out||!/^\d+$/.test(first)||!/^\d+$/.test(end)||Number(end)<=Number(first))throw Error('expected directory and [first,end) indices');
const root=resolve(out),target=join(root,'links/bus-map'),info=join(root,'survey');
mkdirSync(target,{recursive:true});mkdirSync(info,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const atomic=(p,value)=>{writeFileSync(p+'.part',value);renameSync(p+'.part',p)};
const {view,pin,original}=await linksFixture(),groundAt=linkGround({view,pin,original});
const specs=[null,...releasedRegionalGroups()];
if(specs.length!==1809)throw Error('review changed bus directory');
const source=sha(JSON.stringify({pin,keys:specs.map(s=>s&&(s.runs??[s]).map(r=>r.key))}));
const started=Date.now(),counts={};
for(let i=Number(first);i<Math.min(specs.length,Number(end));i++){
  const id=String(i).padStart(4,'0'),name='r-'+id+'.json',file=join(target,name),meta=join(info,id+'.json');
  const spec=specs[i],key=spec?.key??'silver-bus:01',legs=spec?.runs?.length??1,t=Date.now();
  let row;
  if(existsSync(meta)){
    row=JSON.parse(readFileSync(meta));
    if(row.source!==source||row.key!==key||row.digest&&row.digest!==sha(readFileSync(file)))throw Error('different reference '+id);
    if(row.status==='error')row=null;
  }
  if(!row){
    row={id,key,source,legs};
    try{
      const result=spec?await surveyRegionalGroup(spec,{original,groundAt}):{group:await silverGroup(original,groundAt)};
      const {group,dispatcher}=result;
      if(!group){row.status=result.unavailable??'unknown';row.detail=result.detail}
      else{
        auditBusMotion(group,dispatcher,original);
        const bytes=Buffer.from(JSON.stringify(group));
        const data=Buffer.from(JSON.stringify({codec:'gzip',data:gzipSync(bytes,{level:9}).toString('base64')}));
        if(data.length>1_000_000||bytes.length>6_000_000)throw Error('bus payload too large');
        atomic(file,data);
        Object.assign(row,{status:'verified',city:group.city,bytes:data.length,raw:bytes.length,
          digest:sha(data),name,stations:group.stations.map(s=>[s.siteId,s.name,...s.street])});
      }
    }catch(error){
      row.status='error';row.detail=String(error?.stack??error).slice(0,900);
    }
    row.ms=Date.now()-t;
    atomic(meta,JSON.stringify(row));
    appendFileSync(join(root,'progress.jsonl'),JSON.stringify({i,key,status:row.status,legs,ms:row.ms,detail:row.detail})+'\n');
  }
  counts[row.status]=(counts[row.status]??0)+1;
  if(i%25===0||row.status==='error')console.log(JSON.stringify({i,elapsed:Date.now()-started,counts,detail:row.detail}));
}
console.log(JSON.stringify({counts,elapsed:Date.now()-started}));
if(counts.error)process.exitCode=1;
