import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {nationDataSingleLoad} from './nation-data-single-load.mjs';
const meta=JSON.parse(readFileSync(new URL('./nation-data-single-load-r1069.json',import.meta.url)));
const read=name=>readFileSync(new URL('../../../../site'+name,import.meta.url),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
function oldRetainedFiles(){
 const files=new Map([[meta.table.path,read(meta.table.path)],[meta.control.path,read(meta.control.path).replace("./city2d-nation-data.js'","./city2d-nation-data.js?v=w63owner2-r149-pr71'")]]);
 for(const {path} of meta.entries){
  const src=read(path);
  // These two retained resources had the same build stamp on their static imports.
  files.set(path,src.replace(/(from '\.\/city2d-[a-z-]+\.js)'/g,"$1?v=w63owner3-nation296'"));
 }
 return files
}
test('exact two consumers only; public national table and all other imports untouched, reverse round trip',()=>{
 const source=oldRetainedFiles(),g=nationDataSingleLoad(source);
 assert.deepEqual([...g.keys()],meta.entries.map(x=>x.path));
 const installed=new Map([...source,...g]);
 for(const row of meta.entries){
  assert.equal(sha(g.get(row.path)),row.toSha256);
  assert.equal(g.get(row.path).replace(row.new,row.old),source.get(row.path))
 }
 const undo=nationDataSingleLoad(installed,{reverse:true});
 assert.deepEqual(new Map([...installed,...undo]),source);
});
test('stale canonical table, owner, consumer or double apply refuse without partial change',()=>{
 const old=oldRetainedFiles(),candidate=nationDataSingleLoad(old);
 for(const key of [...old.keys()]){
  const stale=new Map(old);stale.set(key,stale.get(key)+'\n');const before=[...stale];assert.throws(()=>nationDataSingleLoad(stale));assert.deepEqual([...stale],before);
 }
 const mixed=new Map(old);mixed.set(meta.entries[0].path,candidate.get(meta.entries[0].path));assert.throws(()=>nationDataSingleLoad(mixed));
 assert.throws(()=>nationDataSingleLoad(new Map([...old,...candidate])));assert.throws(()=>nationDataSingleLoad(old,{reverse:true}));
});
