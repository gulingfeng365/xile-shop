// Offline design inspector. Only the public reader and rendering modules
// are included. No Worker code, live users, session key or network request.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {readArtifact,sha} from '../artifact.mjs';
import {national} from '../../../../site/city2d-grid.js';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const requireOK=(v,message)=>{if(!v)throw Error(message)};
const json=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const cspHash=source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'";
const imports={};
function portable(code) {
  // The small static module graph has no packages or runtime imports.
  return code.replace(/\bfrom\s*['"]\.\/(city2d-[\w.-]+\.js)['"]/g,(_,name)=>{
    const key='map/'+name;
    if(!Object.hasOwn(imports,key)){
      imports[key]=null;
      const source=portable(read('../../../../site/'+name));
      requireOK(!/\bimport\s*\(|\bfrom\s*['"](?!map\/)/.test(source),'unexpected module path '+name);
      imports[key]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
    }
    return "from '"+key+"'";
  });
}

const [root,pinFile,output]=process.argv.slice(2);
requireOK(national&&root&&pinFile&&output,'CITY_NATIONAL=1 node review/build.mjs MAP INDEPENDENT_PIN NEW_HTML');
const {pin,manifest,district}=readArtifact(root,JSON.parse(readFileSync(pinFile)));
requireOK(manifest.districts.length===296,'incomplete country');
const files={},examples={},schedule={};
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
  // Only ship the compiled timetable, not game session or vehicle code.
  for(const source of shard.metro.lines){
    const line=compileMetroLine(source);
    requireOK(!Object.hasOwn(schedule,line.id)&&row.lines.includes(line.id),'invalid line '+line.id);
    schedule[line.id]=[line.headwayMs,line.vehicles.length];
  }
  const todo=q=>!types.has(shard.specs[q<0?shard.legacy[-q-1][1]:q].type);
  for(const place of shard.places)for(const r of place.blocks){
    if(!r[5].some(todo)&&!r[6].some(todo))continue;
    for(const q of readBlock(shard,place,r).lots)if(!types.has(q.spec.type))types.set(q.spec.type,q.id);
  }
  examples[row.id]=[...types.values()];
}
requireOK(Object.keys(schedule).length===manifest.summary.streets.metroLines,'missing metro timetable');
const main='const schedule='+json(schedule)+';\n'+portable(read('view.js')),map=json({imports});
const source=read('page.html').replace('%%STYLE%%',()=>read('style.css'))
  .replace('%%MAP%%',()=>map).replace('%%SCRIPT%%',()=>main)
  .replace('%%HASHES%%',()=>cspHash(map)+' '+cspHash(main))
  .replace('%%DATA%%',()=>json({pin,files,examples}));
requireOK(!source.includes('%%'),'unbound page');
writeFileSync(output,source,{flag:'wx'});
console.log(JSON.stringify({pin,bytes:Buffer.byteLength(source),digest:sha(source),
  modules:Object.keys(imports).length,mapFiles:Object.keys(files).length}));
