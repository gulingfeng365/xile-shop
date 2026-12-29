// Offline design inspector. Only the public reader and rendering modules
// are included. No Worker code, live users, session key or network request.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {routeIndex} from './routes.mjs';
import {readArtifact,sha} from '../artifact.mjs';
import {national} from '../../../../site/city2d-grid.js';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const requireOK=(v,message)=>{if(!v)throw Error(message)};
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const cspHash=source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'";
const imports={};
function portable(code) {
  // The small static module graph has no packages or runtime imports.
  return code.replace(/\bfrom\s*['"]\.\/(city2d-[\w.-]+\.js|lookup\.js)['"]/g,(_,name)=>{
    const key='map/'+name;
    if(!Object.hasOwn(imports,key)){
      imports[key]=null;
      const source=portable(read(name==='lookup.js'?name:'../../../../site/'+name));
      // A quoted field name such as ['line','from','to'] isn't an import.
      requireOK(!/\bimport\s*[(\x27"]|(?<!['"])\bfrom\s*['"](?!map\/)/.test(source),'unexpected module path '+name);
      imports[key]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
    }
    return "from '"+key+"'";
  });
}

const [root,pinFile,output,proofDir,proofEvidence]=process.argv.slice(2);
requireOK(national&&root&&pinFile&&output,'CITY_NATIONAL=1 node review/build.mjs MAP INDEPENDENT_PIN NEW_HTML [PROOF_DIR]');
const {pin,manifest,district}=readArtifact(root,JSON.parse(readFileSync(pinFile)));
requireOK(manifest.districts.length===296,'incomplete country');
const files={},examples={},schedule={};
const receipts=new Map(),accessDigests={},routes={},connections=new Map();
if(proofDir){
  const receipt=file=>JSON.parse(proofEvidence?readFileSync(join(proofEvidence,file)):read('evidence/'+file));
  const survey=receipt('services-national.json');
  assert.deepEqual(survey.pin,pin);
  assert.ok(survey.ok&&!survey.stats.pending);
  for(const r of survey.districts)receipts.set(r.id,r);
  assert.equal(receipts.size,manifest.districts.length);
  const audit=receipt('interchanges.json');
  assert.deepEqual(audit.pin,pin);
  for(const trip of audit.journeys)connections.set(trip.id,trip);
  assert.equal(connections.size,survey.stats.transfer);
}
let longest=null;
const railSearch=[];
function add(path,digest){
  const bytes=readFileSync(join(root,path));
  requireOK(sha(bytes)===digest,'changed '+path);
  files[path]=gzipSync(bytes,{level:9}).toString('base64');
}
add('manifest.json',pin.manifestDigest);
add('directory.json',manifest.directory.digest);
for(const row of manifest.districts){
  add('districts/'+row.id+'.json',row.digest);
  // Index one real door per type instead of constructing every building
  // in a metropolis each time somebody opens the type picker on a phone.
  const shard=district(row.id),types=new Map();
  if(proofDir){
    const raw=readFileSync(join(proofDir,row.id+'.json'));
    const {index,count}=routeIndex(shard,raw,receipts.get(row.id),connections);
    const data=Buffer.from(JSON.stringify(index));
    accessDigests[row.id]=sha(data);
    files['access/'+row.id]=gzipSync(data,{level:9}).toString('base64');
    for(const [k,n] of Object.entries(count))routes[k]=(routes[k]??0)+n;
  }
  // The search index points at the existing, digest-checked district data.
  const yards=new Map((shard.metro.yards??[]).flatMap(q=>q.feeds.map(f=>[f[0],q.id])));
  for(const source of shard.metro.lines){
    const line=compileMetroLine(source);
    railSearch.push([row.id,line.id,line.name,yards.get(line.id),
      line.stations.map(s=>[s.name,s.id,s.hub,...s.exits.flatMap(g=>[g.name,g.id])])]);
    requireOK(!Object.hasOwn(schedule,line.id)&&row.lines.includes(line.id),'invalid line '+line.id);
    const from=line.stations[0].id,to=line.stations.at(-1).id;
    const out=nextMetroDeparture(line,from,to,0),back=nextMetroDeparture(line,to,from,0);
    requireOK(out?.rideMs>0&&back?.rideMs>0,'unserved station pair '+line.id);
    schedule[line.id]=[line.headwayMs,line.vehicles.length,out.rideMs,back.rideMs];
    if(!longest||line.lengthM>longest.lengthM)
      longest={district:row.id,id:line.id,lengthM:line.lengthM};
  }
  const todo=q=>!types.has(shard.specs[q<0?shard.legacy[-q-1][1]:q].type);
  for(const place of shard.places)for(const r of place.blocks){
    if(!r[5].some(todo)&&!r[6].some(todo))continue;
    for(const q of readBlock(shard,place,r).lots)if(!types.has(q.spec.type))types.set(q.spec.type,q.id);
  }
  examples[row.id]=[...types.values()];
}
requireOK(Object.keys(schedule).length===manifest.summary.streets.metroLines,'missing metro timetable');
if(proofDir)assert.equal(routes.homes,manifest.summary.housing.buildings);
const main='const schedule='+json(schedule)+',longest='+json(longest)+',railSearch='+json(railSearch)+',accessDigests='+json(accessDigests)+';\n'+
  portable(read('view.js')),map=json({imports});
const controls=read('../../../../site/city2d-rebuild.css');
const panel=controls.indexOf('#xlRailPanel{');
requireOK(panel>0,'missing railway inspection styles');
const source=read('page.html').replace('%%STYLE%%',()=>read('style.css')+'\n'+controls.slice(panel))
  .replace('%%MAP%%',()=>map).replace('%%SCRIPT%%',()=>main)
  .replace('%%HASHES%%',()=>cspHash(map)+' '+cspHash(main))
  .replace('%%DATA%%',()=>json({pin,files,examples}));
requireOK(!source.includes('%%'),'unbound page');
writeFileSync(output,source,{flag:'wx'});
console.log(JSON.stringify({pin,bytes:Buffer.byteLength(source),digest:sha(source),
  modules:Object.keys(imports).length,mapFiles:Object.keys(files).length-receipts.size,
  accessFiles:receipts.size,routes}));
