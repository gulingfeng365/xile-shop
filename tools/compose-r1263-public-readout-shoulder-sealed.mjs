// Exact, optional public read-only evidence + ordinary road visual candidate.
// Source composition only. No game, account, data write, upload or release.
import {stageR1263CShoulderEntry} from './compose-r1263-c-shoulder-optional.mjs';
import {stageR1262WorkforceTradeTime} from './stage-r1262-workforce-trade-time.mjs';
import {stageR1263PopulationMobilityTime,mobilityTimePairs} from './stage-r1263-population-mobility-time.mjs';
import {stageR1263PublicSealedModelActivity,edits as sealedPairs} from './stage-r1263-public-sealed-model-activity.mjs';
import {exactR1263} from './compose-r1263-signed-shoulder-material.mjs';
const enc=new TextEncoder(),ck=(x,m)=>{if(!x)throw Error(m)},sha=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)),b=>b.toString(16).padStart(2,'0')).join('');
const main='world63-map296-entry.mjs',workforce='pop-formal-workforce-capacity-runtime.mjs',statistics='world63-statistics-runtime.mjs';
export const exactPublicReadoutShoulderSealed=Object.freeze({
 sourceOnly:true,mayDeploy:false,officialAcceptance:false,formalWrites:0,requiredMainModule:main,
 original:{roster:'db7a96fab6c53d1f5af8e9b3bd9b5913ecac8d0fbda40cbd89716934363ea158',frame:'0843209e075692f6a96fe5f8f8e969cea3edea4022af8ca88448997867d180b8',framed:36913936},
 priorCShoulderMobility:{frame:'26fd35df0f9be82538d04393528fc65265d550934647f778439bfa25a97d4d97',statistics:'995459ca32036e04283df06a4e761eb97aae239f87f8a3789d2d36c0e68df45d'},
 priorSealedMobility:{frame:'1e93251f9881333ad57c391bfb904ba2ff8a73166ebdb8d4bd6c366fd559f341',statistics:'d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8'},
 candidate:{frame:'0e3bf2cac9b110211cf99b22fd3bf9c534e049f27fecf5d55a47f93885571f58',roster:'5043902371d2197affbda9925de0697d02f722fc96c3636a22f74e30310e5b05',framed:36915758,changed:[
  {name:workforce,bytes:33712,sha:'fc021247064a102b1d702dbc4cc2bd14b6b0ec0080a0ac9fe6ca4c53e8fefe16'},
  {name:main,bytes:2918560,sha:'7d9db0cec75fc75ef687b79c9b9b5f58128faf9040eb207a0b76f49d91d93d1d'},
  {name:statistics,bytes:553416,sha:'d6854186e65705b3eedc62870f7b8d23ca5580ac1b673c853f94a2367e61fff8'}]},unchangedOtherModules:69,bothOrders:true,exactInverse:true
});
async function summarize(mods){
 const rows=[];for(const name of [...mods.keys()].sort()){const raw=mods.get(name);ck(typeof raw==='string','module bytes');rows.push({name,bytes:enc.encode(raw).length,sha:await sha(raw)})}
 const heads=rows.map(r=>enc.encode(JSON.stringify([r.name,r.bytes,'application/javascript+module'])+'\n')),size=rows.reduce((n,r,i)=>n+r.bytes+heads[i].length,0),buf=new Uint8Array(size);let pos=0;
 for(let i=0;i<rows.length;i++){const bytes=enc.encode(mods.get(rows[i].name));buf.set(heads[i],pos);pos+=heads[i].length;buf.set(bytes,pos);pos+=bytes.length}
 return {rows,roster:await sha(JSON.stringify(rows)+'\n'),frame:await sha(buf),framed:size};
}
function apply(raw,pairs){let out=raw;for(const q of pairs){ck(out.split(q.old).length===2&&!out.includes(q.replacement),'exact independently reviewed original span');out=out.replace(q.old,()=>q.replacement)}let reverse=out;for(const q of [...pairs].reverse()){ck(reverse.split(q.replacement).length===2,'exact inverse span');reverse=reverse.replace(q.replacement,()=>q.old)}ck(reverse===raw,'exact inverse source');return out}
export async function prepareR1263CShoulderSealedMobilityFull({originalModules,observed,material}){
 const p=exactR1263,x=exactPublicReadoutShoulderSealed;
 ck(originalModules instanceof Map&&originalModules.size===72&&observed?.versionId===p.versionId&&observed?.deploymentId===p.deploymentId&&observed?.mainModule===main&&observed?.scriptEtag===p.scriptEtag&&observed?.percentage===100&&observed?.bindingCount===p.bindingCount&&observed?.bindingDigest===p.bindingDigest&&observed?.settingsDigest===p.settingsDigest&&observed?.runtimeDigest===p.runtimeDigest&&observed?.keepOriginalAssets===true,'exact current original metadata');
 const o=await summarize(originalModules);ck(o.roster===x.original.roster&&o.frame===x.original.frame&&o.framed===x.original.framed,'exact original full 72-module frame');
 const entry=await stageR1263CShoulderEntry(originalModules.get(main),material),jobs=stageR1262WorkforceTradeTime('workforce',originalModules.get(workforce)),base=originalModules.get(statistics),mob=stageR1263PopulationMobilityTime(base),sealed=stageR1263PublicSealedModelActivity(base),both=apply(mob,sealedPairs);
 ck(both===apply(sealed,mobilityTimePairs)&&await sha(mob)===x.priorCShoulderMobility.statistics&&await sha(both)===x.priorSealedMobility.statistics,'exact overlapping statistical source, same result in both orders');
 const modules=new Map(originalModules);modules.set(main,entry);modules.set(workforce,jobs);modules.set(statistics,both);
 const a=await summarize(modules),changed=a.rows.filter((r,i)=>r.sha!==o.rows[i].sha);
 ck(a.roster===x.candidate.roster&&a.frame===x.candidate.frame&&a.framed===x.candidate.framed&&JSON.stringify(changed)===JSON.stringify(x.candidate.changed),'exact real complete candidate');
 ck([...modules].filter(([n])=>n!==main&&n!==workforce&&n!==statistics).every(([n,r])=>originalModules.get(n)===r),'69 other modules exact');
 return {modules,proof:x};
}

