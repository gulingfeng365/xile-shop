const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex'),git=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0').update(s).digest('hex');
let input='';require('readline').createInterface({input:process.stdin}).on('line',l=>{if(l==='ENDDATA')run(JSON.parse(input)).catch(e=>{console.error(e.stack);process.exit(1)});else input+=l});
async function run(d){const raw={};for(const[p,v]of Object.entries(d.map)){let s=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
for(const[p,v]of Object.entries(d.canonical)){assert.equal(git(v.raw),v.gitBlob,p);raw['/'+p]=v.raw}
assert.equal(sha(d.legal),d.legalSha);raw['/development/society/legal.mjs']=d.legal;const city=raw['/site/city2d.js'];assert.equal(sha(city),d.citySha);new vm.SourceTextModule(city);
const hostCode=city.slice(city.indexOf('function canEnterSilver('),city.indexOf('function matchingBusLine('))+city.slice(city.indexOf('let autoNavTimer=null,lastAutoNavAdvance=null;'),city.indexOf('function cancelAutoTrip('));
const tests=[],context=vm.createContext({hostCode,process:{env:{CITY_NATIONAL:'1'}},console,performance,URL,URLSearchParams,TextEncoder,TextDecoder,structuredClone,crypto:crypto.webcrypto,atob,btoa,setTimeout,clearTimeout,setImmediate,Response,Request,Headers,Blob});
for(const[p,s]of Object.entries(d.tests))raw['/'+p]=s;
const cache=new Map(),mod=id=>{if(cache.has(id))return cache.get(id);let m;const synth=(names,fn)=>new vm.SyntheticModule(names,fn,{context,identifier:id});
if(id==='node:test')m=synth(['default','test'],function(){const t=(name,fn)=>tests.push([name,fn]);this.setExport('default',t);this.setExport('test',t)});
else if(id==='node:assert/strict')m=synth(['default'],function(){this.setExport('default',assert)});
else if(id==='node:fs')m=synth(['readFileSync'],function(){this.setExport('readFileSync',u=>{assert.ok(raw[u.pathname],u.pathname);return raw[u.pathname]})});
else{assert.ok(raw[id],id);m=new vm.SourceTextModule(raw[id],{context,identifier:id,initializeImportMeta(meta){meta.url='file://'+id}})}cache.set(id,m);return m};
for(const p of Object.keys(d.tests)){const root=mod('/'+p);await root.link((s,r)=>mod(s.startsWith('node:')?s:new URL(s,'file://'+r.identifier).pathname.replace(/^\/world63-assets\//,'/site/')));await root.evaluate()}
const results=[];for(const[n,f]of tests){await f();results.push({name:n,pass:true})}console.log(JSON.stringify({results,candidateCity:sha(city),actualPackedLegal:sha(d.legal),actualPackedPocket:sha(raw['/site/city2d-pocket.js']),actualSources:Object.keys(d.map).length,canonicalGitSources:Object.keys(d.canonical).length,modules:cache.size,native:process.version}));process.exit(0)}
