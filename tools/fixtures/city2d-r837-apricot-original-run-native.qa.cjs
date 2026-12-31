const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runOwner(data){
 const raw={};for(const [p,v] of Object.entries(data.bundle.mapData)){const s=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,v]of Object.entries(data.extras)){const s=zlib.gunzipSync(Buffer.from(v.chunks.join(''),'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,s]of Object.entries(data.sources))raw['/'+p]=s;
 for(const [name,changes] of [['/city2d-apricot-network.js',data.changes.network],['/city2d-bus-ride-resume.js',data.changes.resume]]){const key='/site'+name,base=raw[key],p=data.proof.assets.find(x=>x.name===name);assert.equal(sha(base),p.oldSha);raw[key]=changes.reduce((s,[a,b])=>{assert.equal(s.split(a).length,2);return s.replace(a,()=>b)},base);assert.equal(sha(raw[key]),p.newSha);}
 const tests=[],ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log:console.log,warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,setImmediate,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Request,Headers,Blob});const cache=new Map();
 function mod(id){if(cache.has(id))return cache.get(id);let m;if(id.startsWith('node:')){
 const exports=id==='node:test'?{default:(name,fn)=>tests.push({name,fn})}:id==='node:assert/strict'?{default:assert}:id==='node:sqlite'?{DatabaseSync}:id==='node:fs'?{readFileSync:u=>raw[new URL(u).pathname]}:null;assert.ok(exports,id);m=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v]of Object.entries(exports))this.setExport(k,v)},{context:ctx,identifier:id});}
 else{const p=new URL(id).pathname;assert.ok(raw[p],'missing actual module '+p);m=new vm.SourceTextModule(raw[p],{context:ctx,identifier:id,initializeImportMeta(meta){meta.url=id}})}cache.set(id,m);return m}
 const name='https://xile.invalid/development/society/road-zebra-r829-server.test.mjs';const m=mod(name);await m.link((s,p)=>mod(s.startsWith('node:')?s:new URL(s,p.identifier).href));await m.evaluate();const results=[];
 for(const t of tests){try{await t.fn();results.push({name:t.name,pass:true})}catch(e){results.push({name:t.name,pass:false,error:String(e.stack||e).slice(0,3000)})}}return {results,modules:cache.size,actualMapSources:Object.keys(raw).filter(x=>x.startsWith('/site/')).length,auth:'exact R837 public map/physical vehicle timeline and browser storage fixture'}
}
let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>{input+=d;const i=input.indexOf('\n__XILE_OWNER_DONE__\n');if(i>=0){process.stdin.pause();runOwner(JSON.parse(input.slice(0,i))).then(x=>{console.log(JSON.stringify(x));process.exit(x.results.every(y=>y.pass)?0:1)},e=>{console.error(e);process.exit(1)})}});

