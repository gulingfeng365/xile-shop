const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runOwner(data){
 const raw={};for(const [p,v] of Object.entries(data.bundle.mapData)){const s=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,v]of Object.entries(data.extras)){const s=zlib.gunzipSync(Buffer.from(v.chunks.join(''),'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,s]of Object.entries(data.sources))raw['/'+p]=s;
 const tests=[],ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log(){},warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,setImmediate,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Request,Headers,Blob});const cache=new Map();
 function mod(id){if(cache.has(id))return cache.get(id);let m;if(id.startsWith('node:')){
 const exports=id==='node:test'?{default:(name,fn)=>tests.push({name,fn})}:id==='node:assert/strict'?{default:assert}:id==='node:sqlite'?{DatabaseSync}:id==='node:fs'?{readFileSync:u=>raw[new URL(u).pathname]}:null;assert.ok(exports,id);m=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v]of Object.entries(exports))this.setExport(k,v)},{context:ctx,identifier:id});}
 else{const p=new URL(id).pathname;assert.ok(raw[p],'missing actual module '+p);m=new vm.SourceTextModule(raw[p],{context:ctx,identifier:id,initializeImportMeta(meta){meta.url=id}})}cache.set(id,m);return m}
 const name='https://xile.invalid/development/society/world63-paid-owner-current-native.test.mjs';const m=mod(name);await m.link((s,p)=>mod(s.startsWith('node:')?s:new URL(s,p.identifier).href));await m.evaluate();const results=[];
 for(const t of tests){try{await t.fn();results.push({name:t.name,pass:true})}catch(e){results.push({name:t.name,pass:false,error:String(e.stack||e).slice(0,3000)})}}return {results,modules:cache.size,actualMapSources:Object.keys(raw).filter(x=>x.startsWith('/site/')).length,auth:'current exact extracted authorizeWorld63 session SQL/hash/readClock; actual current authority-read/storage/world-clock-contract/visual-return; original owner; isolated DB and clock'}
}
let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>{input+=d;const i=input.indexOf('\n__XILE_OWNER_DONE__\n');if(i>=0){process.stdin.pause();runOwner(JSON.parse(input.slice(0,i))).then(x=>{console.log(JSON.stringify(x));process.exit(x.results.every(y=>y.pass)?0:1)},e=>{console.error(e);process.exit(1)})}});
