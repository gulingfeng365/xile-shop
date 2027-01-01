// Offline additional release. Always require a verified base directory and
// a different empty destination. Base bytes and passenger clocks stay fixed.
// CITY_NATIONAL=1 node links/bus-extend.mjs BASE BASE_PIN PROPOSALS NEW_ROOT --admit-short-turns
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {busManifest,busRoot,busFormat} from './bus-reader.mjs';
import {sealBusRows} from './bus-seal.mjs';
import {cityBusEvidence} from './bus-reschedule.mjs';
import {approvedShortTurn,shortTurnEligible} from './bus-short-turn-build.mjs';
import {releasedRegionalGroups} from './bus-survey.mjs';
import {silverRightBus} from '../../../../site/city2d-physical-bus.js';

const raw=q=>Buffer.from(JSON.stringify(q));
const sha=b=>createHash('sha256').update(b).digest('hex');
const check=(ok,why)=>{if(!ok)throw Error('bus extension '+why)};
function validate(bytes,ref){
  check(ref&&ref.bytes===bytes.length&&ref.digest===sha(bytes),'modified '+ref?.key);
  return JSON.parse(bytes);
}
export function extendBusRows({readBase,readProposal,write,read,specs,pin,anchor,admit}){
  check(anchor?.key===busManifest&&sha(raw(anchor.pin))===sha(raw(pin)),'base pin');
  const original=validate(readBase(busManifest),anchor);
  const keys=specs.map((s,i)=>i?(s.runs??[s]).map(r=>r.key):null);
  const source=sha(raw({pin,keys}));
  check(original.format===busFormat&&sha(raw(original.pin))===sha(raw(pin))&&original.source===source,
    'base source');
  const serving=new Map(original.routes.map(r=>[r.group,r]));
  check(serving.size===original.routes.length&&serving.size===original.stats.groups&&
    serving.size+Object.values(original.stats.unavailable).reduce((a,b)=>a+b,0)===specs.length,'base coverage');
  const rows=[],shortTurns=[],unavailable=[];
  for(const [i,spec] of specs.entries()){
    const id=String(i).padStart(4,'0'),key=spec.key,path='survey/'+id+'.json';
    const q=JSON.parse(readBase(path)),ref=serving.get(key);
    check(q.id===id&&q.key===key&&q.source===source&&q.legs===(keys[i]?.length??1),'registration '+key);
    const asset=busRoot+'r-'+id+'.json';
    let result=q,services=keys[i]??[key];
    if(ref){
      check(q.status==='verified'&&ref.key===asset&&!ref.shortTurn&&
        !q.shortTurn&&ref.digest===q.digest,'replace attempt '+key);
      const bytes=readBase(asset);
      validate(bytes,ref);write(asset,bytes);
    }else{
      check(q.status!=='verified'&&!q.digest&&!q.name,'unmatched '+id);
      const permission=admit===true||admit instanceof Map&&admit.get(id);
      if(permission&&shortTurnEligible(q)){
        const row=JSON.parse(readProposal(path));
        check(row.id===id&&['unavailable','candidate'].includes(row.status),'incomplete '+id);
        if(row.status==='candidate'){
          const approved=approvedShortTurn(spec,q,row,readProposal('pending/'+id+'.json'),permission);
          result=approved.result;services=approved.assessment.services;
          write(asset,approved.bytes);
          shortTurns.push(approved.assessment);
        }
      }
      if(result===q)unavailable.push({id,key,services:services.length,city:spec.stops[0].city??0,
        status:q.status,detail:q.detail});
    }
    write(path,raw(result));
    rows.push({id,key,services,result});
  }
  check(shortTurns.length>0&&
    (!(admit instanceof Map)||admit.size===shortTurns.length),'no matched approvals');
  const revision=sealBusRows({pin,rows,source,read,write});
  const {manifest}=revision;
  for(const r of manifest.routes){
    const prev=serving.get(r.group);
    if(prev){
      check(sha(raw(r))===sha(raw(prev)),'changed vehicle '+r.group);
      serving.delete(r.group);
    }
  }
  check(serving.size===0,'dropped service');
  check(manifest.stats.groups===original.stats.groups+shortTurns.length&&
    manifest.stats.services===original.stats.services+shortTurns.reduce((n,q)=>n+q.services.length,0),
    'unexpected number of services');
  const cities=cityBusEvidence(manifest).map(c=>{
    const inCity=shortTurns.filter(q=>q.city===c.city);
    return inCity.length?{...c,shortTurns:inCity.length,suspended:inCity.reduce((n,q)=>n+q.suspended.length,0)}:c;
  });
  const largest=Math.max(revision.anchor.bytes,...cities.flatMap(c=>c.files.map(f=>f.bytes)));
  const report={anchor:revision.anchor,base:anchor,source,stats:manifest.stats,cities,largest,
    files:cities.reduce((sum,c)=>sum+c.files.length,1),
    bytes:cities.reduce((sum,c)=>sum+c.bytes,revision.anchor.bytes),shortTurns,unavailable};
  write('links-bus-pin.json',raw(revision.anchor));
  write('links-bus-evidence.json',raw(report));
  return report;
}
export function extendBusDirectory(base,anchor,proposals,output,{admit}={}){
  const [first,root,out]=[base,proposals,output].map(s=>resolve(s));
  check(new Set([first,root,out]).size===3&&(!existsSync(out)||!readdirSync(out).length),'new directory required');
  check(admit===true||admit instanceof Map&&admit.size,'explicit approval required');
  const pin=JSON.parse(readFileSync(new URL('../rail-map/pin.json',import.meta.url)));
  const specs=[silverRightBus,...releasedRegionalGroups()];
  mkdirSync(join(out,busRoot),{recursive:true});mkdirSync(join(out,'survey'),{recursive:true});
  const load=root=>key=>readFileSync(join(root,key));
  return extendBusRows({readBase:load(first),readProposal:load(root),read:load(out),
    write:(key,bytes)=>writeFileSync(join(out,key),bytes,{flag:'wx'}),pin,anchor,specs,admit});
}
if(import.meta.main){
  const [base,anchor,proposals,out,flag,...unknown]=process.argv.slice(2);
  check(!unknown.length&&flag==='--admit-short-turns','expected BASE BASE_PIN PROPOSALS NEW_ROOT --admit-short-turns');
  const {anchor:next,stats,files,bytes,largest}=extendBusDirectory(base,JSON.parse(readFileSync(anchor)),
    proposals,out,{admit:true});
  console.log(JSON.stringify({anchor:next,stats,files,bytes,largest}));
}
