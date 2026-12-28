// Run in a fresh Node process after world63-national-life-workerd.test.mjs.
// node --expose-gc world63-national-life-memory.mjs BUILD_DIR SAVED_REPORT
// This measures live JS and array buffers after forced GC at selected
// allocation points, not a Workerd memory limit, CPU budget or RSS peak.
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const digest=v=>createHash('sha256').update(v).digest('hex');
function file(bytes){
 return {size:bytes.byteLength,arrayBuffer:()=>bytes.buffer,customMetadata:{digest:digest(bytes)}};
}

async function profile(folder,report){
 assert.ok(folder&&report&&globalThis.gc,'use node --expose-gc world63-national-life-memory.mjs BUILD_DIR SAVED_REPORT');
 const read=name=>readFileSync(join(folder,name)),json=name=>JSON.parse(read(name+'.json'));
 const {root,sha256}=json('manifest'),catalogue=json('catalogue');
 const {district,population}=catalogue.rows.reduce((a,b)=>a.population>b.population?a:b);
 assert.equal(digest(read('catalogue.json')),root);
 assert.equal(digest(read('national-life.mjs')),sha256);
 const closure=Object.entries(JSON.parse(readFileSync(report))).find(([k])=>k.endsWith('/'+root+'/1/complete'))?.[1];
 assert.ok(closure,'need a day 1 Workerd seal for this exact build');
 const seal=file(new TextEncoder().encode(closure));
 const reference=JSON.parse(closure).entries.find(e=>e.district===district);
 const {createNationalLife,nationalLifeAuthority}=await import(pathToFileURL(join(resolve(folder),'national-life.mjs')));
 const dayOne='national-life/'+root+'/1/';
 let saved;
 const archive={
  get(key){
   if(key===dayOne+'complete')return seal;
   assert.equal(key,dayOne+district);
   return saved;
  },
  put(key,bytes,options){
   assert.equal(digest(bytes),options.customMetadata.digest);
   if(key===dayOne+district)saved=file(bytes);
   else assert.equal(key,'national-life/'+root+'/2/'+district);
   return true;
  }
 };
 const model=await createNationalLife({root,catalogue,archive,enabled:true,allowProgress:true,
  loadSource:id=>new Uint8Array(read('districts/'+id+'.json'))},nationalLifeAuthority);
 const stages={};
 let current;
 function sample(){
  globalThis.gc();globalThis.gc();
  const {heapUsed,arrayBuffers}=process.memoryUsage();
  current.peakLiveBytes=Math.max(current.peakLiveBytes,heapUsed+arrayBuffers);
  current.samples++;
 }
 const original=new Map(),subtle=crypto.subtle,priorDigest=subtle.digest;
 try{
  for(const name of ['Uint8Array','Uint16Array','Uint32Array','Int8Array','Int32Array','Float64Array','ArrayBuffer']){
   original.set(name,globalThis[name]);
   globalThis[name]=new Proxy(globalThis[name],{construct(ctor,args){
    const view=new ctor(...args);
    if(view.byteLength>=1000000)sample();
    return view;
   }});
  }
  subtle.digest=function(algorithm,bytes){
   if(bytes.byteLength>=2000000)sample();
   return priorDigest.call(this,algorithm,bytes);
  };
  for(const key of ['day1','day2','read']){
   current=stages[key]={peakLiveBytes:0,samples:0};
   sample();
   if(key==='read'){
    const view=await model.openDistrict(1,district,seal.customMetadata.digest);
    const {id,population}=view.streetGroups()[0];
    assert.equal(view.familyAt(id,population).local,population);
    sample();
   }else{
    const result=await model.advance(key==='day1'?1:2,district);
    if(key==='day1')assert.equal(result.hash,reference.hash,'day 1 differs from Workerd');
    current.worked=result.report.worked;
   }
   sample();
  }
 }finally{
  for(const [name,ctor] of original)globalThis[name]=ctor;
  subtle.digest=priorDigest;
 }
 console.log(JSON.stringify({root,district,population,stages,dayOneMatchesWorkerd:true}));
}
if(import.meta.main)await profile(...process.argv.slice(2));
