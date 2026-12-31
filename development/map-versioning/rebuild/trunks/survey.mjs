// CITY_NATIONAL=1 node trunks/survey.mjs OD PROFILE
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {readArtifact,hash} from '../artifact.mjs';
import {approved,checked} from '../corridors/evidence.mjs';
import {terrain} from '../corridors/survey.mjs';
import {proposals} from './pattern.mjs';
import assert from 'node:assert/strict';
export const odHash='28c9bc143281286af20c20ba9da6a97f589e0d3917284fa0717ee4c4a8ed73fa';
export function sources(path){
 const evidence=checked(path,odHash);
 assert.deepEqual(evidence.pin,approved);
 const registry=readArtifact(resolve(import.meta.dirname,'../rail-map'),approved);
 const od=new Map(evidence.rows.map(r=>[r.line,r]));
 assert.equal(od.size,4492);
 return {registry,od,at:terrain(),pin:approved};
}
export function survey(input,output){
 const {registry,od,at,pin}=sources(input),stats={},offers=[];
 const rows=registry.manifest.districts;
 let i=0;
 for(const {id} of rows){
  const shard=registry.district(id);
  offers.push(...proposals(shard,pin,od,at(id),stats));
  if(++i%25===0)console.log(i,JSON.stringify(stats),offers.length);
 }
 const plan={parent:pin,odHash,stats,offers};
 console.log('all',i,JSON.stringify(stats),offers.length,hash(plan));
 writeFileSync(output,JSON.stringify(plan),{flag:'wx'});
}
if(import.meta.main)survey(...process.argv.slice(2));
