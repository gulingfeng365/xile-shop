import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const sourceRoot=process.env.ROSTER_ROOT?pathToFileURL(resolve(process.env.ROSTER_ROOT)+'/').href:new URL('../offline-district-cycle/',import.meta.url).href;
const {openingRoster,child,senior,resting}=await import(new URL('national-roster.mjs',sourceRoot));
const {entryStatus}=await import(new URL('national-careers.mjs',sourceRoot));
const {planWorksites,routeFor}=await import(new URL('national-worksites.mjs',sourceRoot));
import {fingerprint,advancePhases,phaseNames} from './current-phase-owner.mjs';
import {verifyCurrentOpening} from './current-phase-opening-adapter.mjs';
const p=process.env.OPENING_FIXTURE,m=JSON.parse(readFileSync(p+'/manifest.json')),src=process.env.MODEL_FIXTURE+'/inputs',catalogue=readFileSync(src+'/catalogue.json'),cat=JSON.parse(catalogue),rows=cat.rows;
assert.equal(await fingerprint(catalogue),m.sourceRoot);
const {manifestHash,...body}=m;assert.equal(await fingerprint(new TextEncoder().encode(JSON.stringify(body))),manifestHash);
let pop=0,processed=0,acts=0,trans=0,counts=new Array(12).fill(0),chunks=0,start=Date.now();
for(const [ix,entry] of m.entries.entries()){
 const row=rows[ix],roster={openingRoster,child,senior,resting,entryStatus,planWorksites,routeFor};
 const v=await verifyCurrentOpening({manifest:m,entry,row,sourceBytes:readFileSync(src+'/districts/'+entry.district+'.json'),compressed:readFileSync(p+'/'+entry.sha+'.gz'),roster,epoch:m.anchor[1],openingWorldMs:m.anchor[3]});
 for(let first=0;first<row.population;first+=16384){const count=Math.min(16384,row.population-first),{phase,plan}=v.range(first,count);
 const out=advancePhases({plan,previous:phase,from:m.anchor[3],through:m.anchor[3]+3600000,epoch:m.anchor[1]});
 assert.equal(out.personMs.reduce((a,b)=>a+b,0),count*3600000);
 for(let i=0;i<counts.length;i++)counts[i]+=out.counts[i];
 processed+=count;acts+=out.policyActivations;trans+=out.transitions.reduce((a,b)=>a+b,0);chunks++;
 }
 pop+=row.population;
 if(ix%16===15||ix===295)console.log(JSON.stringify({districts:ix+1,pop,processed,chunks,acts,trans,counts,ms:Date.now()-start}));
}
assert.equal(pop,25000000);assert.equal(processed,pop);assert.equal(counts.reduce((a,b)=>a+b),pop);
console.log(JSON.stringify({verified:true,manifestHash,phaseCounts:Object.fromEntries(phaseNames.map((x,i)=>[x,counts[i]])),pop,processed,chunks,acts,trans,ms:Date.now()-start}));

