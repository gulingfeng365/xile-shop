import {readFileSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const root=pathToFileURL(resolve(process.env.ROSTER_ROOT)+'/').href;
const {openingRoster,child,senior,resting}=await import(new URL('national-roster.mjs',root)),{entryStatus}=await import(new URL('national-careers.mjs',root)),{planWorksites,routeFor}=await import(new URL('national-worksites.mjs',root));
import {verifyCurrentOpening} from './current-phase-opening-adapter.mjs';import {advancePhases} from './current-phase-owner.mjs';import {decodeDescriptor} from './current-phase-plan-cache.mjs';
const f=process.env.OPENING_FIXTURE,model=process.env.MODEL_FIXTURE,m=JSON.parse(readFileSync(f+'/manifest.json')),cat=JSON.parse(readFileSync(model+'/inputs/catalogue.json')),roster={openingRoster,child,senior,resting,entryStatus,planWorksites,routeFor};
const e=m.entries.find(x=>x.bytes===4677978),r=cat.rows.find(x=>x.district===e.district),a=m.anchor,opts={manifest:m,entry:e,row:r,sourceBytes:readFileSync(model+'/inputs/districts/'+r.district+'.json'),compressed:readFileSync(f+'/'+e.sha+'.gz'),roster,epoch:a[1],openingWorldMs:a[3]};
const measure=async(fn)=>{const wall=Date.now(),cpu=process.cpuUsage(),value=await fn(),c=process.cpuUsage(cpu);return {value,wallMs:Date.now()-wall,cpuMs:(c.user+c.system)/1000}};
const cold=await measure(()=>verifyCurrentOpening(opts)),v=cold.value;
const descriptor=await measure(()=>Array.from({length:4},(_,i)=>{const first=65536*i,count=65536;return v.descriptor(first,count)}));
const lanes=await measure(()=>descriptor.value.map((x,i)=>decodeDescriptor(x,{...opts,first:i*65536,count:65536})));
const results={coldOriginalProof:{wallMs:cold.wallMs,cpuMs:cold.cpuMs},descriptorFourLanes:{wallMs:descriptor.wallMs,cpuMs:descriptor.cpuMs},decodeFourLanes:{wallMs:lanes.wallMs,cpuMs:lanes.cpuMs}};
for(const hour of [1,4]){const times=[];for(const l of lanes.value){const x=await measure(()=>advancePhases({plan:l.plan,previous:l.phase,from:a[3],through:a[3]+hour*3600000,epoch:a[1]}));times.push({wallMs:x.wallMs,cpuMs:x.cpuMs})}
results['hours'+hour]={times,totalCpuMs:times.reduce((n,x)=>n+x.cpuMs,0),maxCpuMs:Math.max(...times.map(x=>x.cpuMs)),totalWallMs:times.reduce((n,x)=>n+x.wallMs,0)}}
console.log(JSON.stringify(results));

