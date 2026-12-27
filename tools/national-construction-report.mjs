// Summarize one complete --frontages run or several disjoint city shards.
// No arguments recheck the saved manifest against this checkout. This fast
// step does not replace generating the physical observations on the map.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {developmentOutput} from './national-output.mjs';

const dir='development/society/national-life/index';
const file=dir+'/verification.json';
const load=path=>JSON.parse(readFileSync(path,'utf8'));
const args=process.argv.slice(2);
const hashes=Object.fromEntries([
 ...['grid','geometry','streets','region','roam','nation','drive-ground','district-infill-geography',
    'residential-units','urban-family-interiors','urban-independent-interiors'].map(f=>'site/city2d-'+f+'.js'),
 ...['blocks','supply','roads'].map(f=>'development/society/national-life/construction-'+f+'.js')
].map(path=>[path,createHash('sha256').update(readFileSync(path)).digest('hex')]));
const saved=args.length?null:load(file);
const rows=saved?saved.rows:args.flatMap(path=>load(path)).sort((a,b)=>a.city-b.city);
assert.equal(rows.length,63);
const summary={sites:0,geometryProbes:0,beds:0,rental:0,owned:0,buildings:0,floors:0,
 units:0,blocks:0,extended:0,eastLink:0,westLink:0,frontages:0,faces:[0,0,0,0]};
const services=load(dir+'/service-roads.json');
for(const [city,item] of rows.entries()){
 const {stats,levels,rows:bytes,sha256}=load(dir+'/build/city-'+city+'.json');
 const raw=gunzipSync(Buffer.from(bytes,'base64'));
 assert.equal(item.city,city);
 assert.equal(item.sha256,createHash('sha256').update(raw).digest('hex'));
 assert.equal(item.sha256,sha256);
 assert.equal(services.cities[city].housingSha,sha256);
 assert.equal(item.sites,levels.length);
 assert.equal(item.rental+item.owned,item.units);
 assert.equal(item.frontages,item.buildings,'Incomplete street coverage');
 assert.equal(item.blocks,item.eastLink+item.westLink);
 assert.equal(item.faces.reduce((a,b)=>a+b,0),item.frontages);
 assert.ok(item.geometryProbes>=item.sites&&item.beds>=item.units&&item.faces.every(x=>x>0));
 for(const [k,v] of Object.entries(stats))assert.deepEqual(item[k],v);
 for(const k of Object.keys(summary)){
   if(k==='faces')item.faces.forEach((n,i)=>{summary.faces[i]+=n});
   else{
     assert.ok(Number.isSafeInteger(item[k])&&item[k]>=0,k);
     summary[k]+=item[k];
   }
 }
}
const source=load(dir+'/supply-review.json');
for(const key of ['units','rental','owned'])assert.equal(summary[key],source.totals[key]);
const report={version:2,scope:'initial construction in isolated developer world',formal:false,writes:0,
  verifiedMapInputs:hashes,serviceSha:services.serviceSha,summary,rows};
if(saved)assert.deepEqual(report,saved);
else writeFileSync(developmentOutput(file),JSON.stringify(report,null,2)+'\n');
console.log(summary);
