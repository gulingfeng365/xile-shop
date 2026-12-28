const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runOwner(data){
 const raw={};for(const [p,v] of Object.entries(data.bundle.mapData)){const s=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,v]of Object.entries(data.extras)){const s=zlib.gunzipSync(Buffer.from(v.chunks.join(''),'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,s]of Object.entries(data.sources))raw['/'+p]=s;
 const base=raw['/site/city2d-traffic.js'];raw['/site/city2d-traffic-original.js']=base;raw['/site/city2d-traffic.js']=data.changes.traffic.reduce((s,[a,b])=>{assert.equal(s.split(a).length,2);return s.replace(a,()=>b)},base);assert.equal(sha(base),data.proof.assets['/city2d-traffic.js'].before);assert.equal(sha(raw['/site/city2d-traffic.js']),data.proof.assets['/city2d-traffic.js'].after);
 const tests=[],ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log:console.log,warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,setImmediate,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Request,Headers,Blob});const cache=new Map();
 function mod(id){if(cache.has(id))return cache.get(id);let m;if(id.startsWith('node:')){
 const exports=id==='node:test'?{default:(name,fn)=>tests.push({name,fn})}:id==='node:assert/strict'?{default:assert}:id==='node:sqlite'?{DatabaseSync}:id==='node:fs'?{readFileSync:u=>raw[new URL(u).pathname]}:null;assert.ok(exports,id);m=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v]of Object.entries(exports))this.setExport(k,v)},{context:ctx,identifier:id});}
 else{const p=new URL(id).pathname;assert.ok(raw[p],'missing actual module '+p);m=new vm.SourceTextModule(raw[p],{context:ctx,identifier:id,initializeImportMeta(meta){meta.url=id}})}cache.set(id,m);return m}
 const name='https://xile.invalid/development/society/r838-contact-episode.test.mjs';const m=mod(name);await m.link((s,p)=>mod(s.startsWith('node:')?s:new URL(s,p.identifier).href));await m.evaluate();const results=[];
 for(const t of tests){try{await t.fn();results.push({name:t.name,pass:true})}catch(e){results.push({name:t.name,pass:false,error:String(e.stack||e).slice(0,3000)})}}return {results,modules:cache.size,actualMapSources:Object.keys(raw).filter(x=>x.startsWith('/site/')).length,auth:'actual R838 public ordinary car body contacts and bounded feedback'}
}

const fs=require('node:fs'),path=require('node:path');
const proof=JSON.parse(fs.readFileSync(path.join(__dirname,'city2d-r838-contact-episode-proof.json'),'utf8'));
if(!process.argv[2])throw Error('Usage: node --experimental-vm-modules city2d-r838-contact-episode-native.qa.cjs <exact R838 packed main module>');
const main=fs.readFileSync(process.argv[2],'utf8');assert.equal(sha(main),proof.mainBefore);
const at=[...main.matchAll(/"([^"\r\n]+)"\s*:\s*"(H4sI[A-Za-z0-9+/=]+)"/g)];assert.equal(at.length,proof.count);
let city=zlib.gunzipSync(Buffer.from(at.find(x=>x[1]==='/city2d.js')[2],'base64')).toString();assert.equal(sha(city),proof.assets['/city2d.js'].before);
for(const [a,b]of proof.changes.city){assert.equal(city.split(a).length,2);city=city.replace(a,b)}
city=city.replace(/city2d-traffic\.js\?v=[^'"]+/g,x=>x+'-r838-contact-episode');assert.equal(sha(city),proof.assets['/city2d.js'].after);
const mapData={};for(const [p,sha]of Object.entries(proof.mapPins)){const hit=at.filter(x=>x[1]===p);assert.equal(hit.length,1,p);mapData[p]={gzip:hit[0][2],sha}}
const sources={'development/society/r838-contact-episode.test.mjs':fs.readFileSync(path.join(__dirname,'city2d-r838-contact-episode-native-case.mjs'),'utf8')};
runOwner({bundle:{mapData},extras:{},sources,changes:proof.changes,proof}).then(x=>{console.log(JSON.stringify(x));process.exit(x.results.every(y=>y.pass)?0:1)},e=>{console.error(e);process.exit(1)});
