// Source-only combined recovery on the exact reviewed #2832 immutable candidate.
// Original R1263 module owners and approved packed parents are pinned;
// only existing measured guide and city leaves change.
import {oldWait,newWait,trafficWaitHelper,oldCaller,newCaller,oldProgress,newProgress} from './stage-r1263-pedestrian-crossing-retain.mjs';
import {scopeWaitEdit} from './stage-r1263-ordinary-scope-wait-promotion.mjs';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const ck=(a,m)=>{if(!a)throw Error(m)};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?enc.encode(s):s))].map(b=>b.toString(16).padStart(2,'0')).join('');
const unpack=async b=>dec.decode(await new Response(new Blob([Uint8Array.from(atob(b),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const pack=async s=>{const b=new Uint8Array(await new Response(new Blob([enc.encode(s)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let t='';for(let i=0;i<b.length;i+=32768)t+=String.fromCharCode(...b.slice(i,i+32768));return btoa(t)};
const slot=(s,name)=>{const key=JSON.stringify('/'+name)+':"',i=s.indexOf(key);ck(i>=0&&s.lastIndexOf(key)===i,'unique packed '+name);const start=i+key.length,end=s.indexOf('"',start);ck(end>start,'packed end');return{start,end,encoded:s.slice(start,end)}};
const replace=(s,a,b)=>{ck(typeof s==='string'&&s.split(a).length===2,'unique reviewed span');const out=s.replace(a,()=>b);ck(out.split(b).length===2&&out.replace(b,()=>a)===s,'reviewed span inverse');return out};
const cityCrossing=[[ 'function steerPlannedFoot(a,b){',trafficWaitHelper+'function steerPlannedFoot(a,b){'],[oldCaller,newCaller],[oldProgress,newProgress]];
const guideCrossing=[[oldWait,newWait],['  return {follow,wait,priority};','  return {follow,wait,priority,progress};']];
const scope=[[scopeWaitEdit.before,scopeWaitEdit.after]];
const apply=(s,edits)=>edits.reduce((a,[before,after])=>replace(a,before,after),s);
const reverse=(s,edits)=>apply(s,edits.slice().reverse().map(([a,b])=>[b,a]));
async function replaceLeaves(s,map){
 const edits=[];
 for(const [name,body] of Object.entries(map))edits.push({...slot(s,name),name,replacement:await pack(body)});
 edits.sort((a,b)=>b.start-a.start);
 const out=edits.reduce((a,x)=>a.slice(0,x.start)+x.replacement+a.slice(x.end),s);
 let inverse=out;
 for(const x of edits.slice().reverse()){ck(inverse.slice(x.start,x.start+x.replacement.length)===x.replacement,'packed inverse anchor '+x.name);inverse=inverse.slice(0,x.start)+x.encoded+inverse.slice(x.start+x.replacement.length)}
 ck(inverse===s,'full packed inverse');
 for(const x of edits)ck(await unpack(slot(out,x.name).encoded)===map[x.name],'actual packed leaf readback '+x.name);
 return out;
}
export async function composeR1263RouteScopeOptional(original,parent){
 ck(await sha(original)==='966e99f1a78de84164177093fc330a9c35dd4b3dfe7743fa3710810f727e8a6d','immutable original entry');
 ck(await sha(parent)==='80266da99c66eff2544e65ccb5120c02242341f8766fe34f76867ecac3f6922f','exact #2832 parent');
 const city='city2d.js',guide='city2d-rebuild-guide.js';
 const oCity=await unpack(slot(original,city).encoded),oGuide=await unpack(slot(original,guide).encoded);
 const pCity=await unpack(slot(parent,city).encoded),pGuide=await unpack(slot(parent,guide).encoded);
 ck(await sha(oCity)==='02dd2e8a3ebf209637fd3c46b90d58193a3c058d77b45a9bf2f1ecd92c8d7e72','original city');
 ck(await sha(oGuide)==='c9ede1b90ae1b1920bb631fee9ca77d47bf624203b96321953bed0156439e037'&&pGuide===oGuide,'original same guide');
 ck(await sha(pCity)==='d69e6f1370a3aaf965b4565f28b9e2b36a35801d7ab883e221fb5aa1f3661eca','original reviewed combined city');
 const cross=apply(oCity,cityCrossing),promote=apply(oCity,scope),newGuide=apply(oGuide,guideCrossing);
 ck(await sha(cross)==='81bfc70f162dcafdad81b0728e10ac47c5c94bd6baccd9a2a6d4817aaab8bb2e','exact #2840 V3 city');
 ck(await sha(newGuide)==='3ece41563490507a3b85fa256fb3a1a3c5a2c4fd0cfef49f1e70198e9d1da94d','exact #2840 V3 guide');
 ck(await sha(promote)==='69d7c466a55a89a5279e540aee70ede22a15f924de762ccd0580579b6bfb6a47','exact #2838 V3 city');
 const a=apply(apply(pCity,cityCrossing),scope),b=apply(apply(pCity,scope),cityCrossing);
 ck(a===b&&reverse(reverse(a,scope),cityCrossing)===pCity&&reverse(reverse(b,cityCrossing),scope)===pCity&&reverse(newGuide,guideCrossing)===pGuide,'disjoint exact source/inverse both orders');
 const out=await replaceLeaves(parent,{[city]:a,[guide]:newGuide});
 return{entry:out,city:a,guide:newGuide,proof:{sourceOnly:true,mayDeploy:false,officialAcceptance:false,changedParentLeaves:[city,guide],parentEntrySHA:await sha(parent),parentCitySHA:await sha(pCity),candidateEntrySHA:await sha(out),candidateEntryBytes:enc.encode(out).length,candidateCitySHA:await sha(a),candidateCityBytes:enc.encode(a).length,candidateGuideSHA:await sha(newGuide),candidateGuideBytes:enc.encode(newGuide).length,sourceBothOrdersEqual:true,inverseExact:true}};
}
