// Owner-only read optimization; original step, kernel, write CAS, clock and
// lease checks remain unchanged. No new Cloudflare binding or public route.
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=x=>Number.isSafeInteger(x)&&x>0;
const digest=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
const safeFile=async(file,max,expected)=>{
 if(!file||!N(file.size)||file.size>max||typeof file.arrayBuffer!=='function')throw Error('invalid-immutable-model-object');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(file.size!==bytes.length||await digest(bytes)!==expected)throw Error('immutable-model-object-digest');
 const metadata=Object.freeze({...file.customMetadata}),etag=file.etag;
 return {bytes,size:bytes.length,etag,customMetadata:metadata,arrayBuffer:async()=>bytes.slice().buffer};
};
const maxSteps=12,maxResidents=2500000;
export function immutableNationalLifeInputWindow(input,root){
 if(!input?.get||!H(root))throw Error('input scope');
 const prefix='national-life-inputs/'+root+'/',pending=new Map();
 let rows=null,loaded=0,residents=0,lastIndex=-1,stopped=false,finished=false;
 const original=k=>input.get(k);
 async function readRow(row){
  const file=await original(prefix+'districts/'+row.district+'.json');
  return safeFile(file,4*1024*1024,row.digest);
 }
 function ahead(index){
  if(stopped||finished||!rows)return;
  let steps=loaded,total=residents;
  for(let i=index+1;i<rows.length&&i<=index+2&&steps<maxSteps&&total<maxResidents;i++){
   const r=rows[i];
   if(!pending.has(i))pending.set(i,readRow(r).then(x=>({ok:true,file:x}),e=>({ok:false,error:e})));
   steps++;total+=r.population;
   if(r.population>=1000000)break;
  }
 }
 return Object.freeze({
  binding:Object.freeze({async get(k){
   if(finished)throw Error('input window finished');
   if(k===prefix+'catalogue.json'){
    const file=await safeFile(await original(k),512*1024,root);
    const parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(file.bytes));
    if(parsed?.rows?.length!==296||parsed?.rows.some(r=>!H(r.digest)||!N(r.population)||typeof r.district!=='string'||!/^YD-[A-Z0-9-]+$/.test(r.district))||new Set(parsed.rows.map(r=>r.district)).size!==296)throw Error('immutable-catalogue-index');
    rows=parsed.rows;
    return file;
   }
   if(!rows||!k.startsWith(prefix+'districts/')||!k.endsWith('.json'))return original(k);
   const id=k.slice((prefix+'districts/').length,-5),index=rows.findIndex(r=>r.district===id);
   if(index<0)return original(k);
   const row=rows[index],candidate=pending.get(index);pending.delete(index);
   if(lastIndex>=0&&index!==lastIndex+1)stopped=true;
   lastIndex=index;loaded++;residents+=row.population;
   if(row.population>=1000000||loaded>=maxSteps||residents>=maxResidents)stopped=true;
   const current=candidate??readRow(row).then(file=>({ok:true,file}),e=>({ok:false,error:e}));
   ahead(index);
   const result=await current;if(!result.ok)throw result.error;return result.file;
  }}),
  async finish(){finished=true;await Promise.all([...pending.values()]);pending.clear()}
 });
}
export function immutableNationalLifeCompleteCache(archive,root,epochId,epochAt){
 if(!archive?.get||!archive?.put||!H(root)||!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!Number.isSafeInteger(epochAt))throw Error('archive scope');
 const prefix='national-life-v1/'+epochId+'/'+epochAt+'/'+root+'/national-life/'+root+'/';
 let one=null;
 const complete=k=>typeof k==='string'&&k.startsWith(prefix)&&/^[1-9][0-9]*\/complete$/.test(k.slice(prefix.length));
 function clone(file){return {size:file.size,etag:file.etag,customMetadata:file.customMetadata,arrayBuffer:async()=>file.bytes.slice().buffer}}
 return Object.freeze({
  async get(k){
   if(!complete(k))return archive.get(k);
   if(one?.key===k)return clone(one.file);
   const file=await archive.get(k);if(!file)return null;
   // Original core performs its own full closure/checksum validation again.
   const expected=file.customMetadata?.digest;
   if(!H(expected))throw Error('unverified-complete-digest');
   const checked=await safeFile(file,4*1024*1024,expected);
   one={key:k,file:checked};
   return clone(checked);
  },
  put(k,v,o){if(one?.key===k)one=null;return archive.put(k,v,o)}
 });
}
export async function stepWithImmutableNationalLifeReads(env,originalStep){
 if(typeof originalStep!=='function')throw Error('original step required');
 const enabled=env?.WORLD63_NATIONAL_LIFE_QUEUE==='disabled'&&env.SOCIETY==='enabled'&&env.WORLD63_OWNER_ROLLOUT==='owner-approved-v1'&&env.WORLD63_DUAL_PHASE==='cutover-v1'&&env.WORLD63_NATIONAL_LIFE_PROGRESS==='owner-approved-model-day-v1'&&env.WORLD63_NATIONAL_LIFE_SCHEDULED==='owner-approved-model-batches-v1';
 if(!enabled||!env.WORLD63_NATIONAL_LIFE_INPUTS?.get||!env.WORLD63_NATIONAL_LIFE_ARCHIVE?.put||!H(env.WORLD63_NATIONAL_LIFE_SOURCE))return originalStep(env);
 const root=env.WORLD63_NATIONAL_LIFE_SOURCE,epochId=env.WORLD63_NATIONAL_LIFE_EPOCH_ID,epochAt=Number(env.WORLD63_NATIONAL_LIFE_EPOCH_AT);
 if(!/^national-initial-world\.formal\.v[12]$/.test(epochId)||!Number.isSafeInteger(epochAt))return originalStep(env);
 const input=immutableNationalLifeInputWindow(env.WORLD63_NATIONAL_LIFE_INPUTS,root),archive=immutableNationalLifeCompleteCache(env.WORLD63_NATIONAL_LIFE_ARCHIVE,root,epochId,epochAt);
 const e=new Proxy(env,{get(t,k){return k==='WORLD63_NATIONAL_LIFE_INPUTS'?input.binding:k==='WORLD63_NATIONAL_LIFE_ARCHIVE'?archive:Reflect.get(t,k)}});
 try{return await originalStep(e)}finally{await input.finish()}
}
