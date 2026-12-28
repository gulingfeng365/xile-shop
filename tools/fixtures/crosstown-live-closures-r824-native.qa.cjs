const vm=require('node:vm'),zlib=require('node:zlib'),assert=require('node:assert/strict'),crypto=require('node:crypto');const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function runCross(data){
 const raw={};for(const [p,v] of Object.entries(data.bundle.mapData)){const s=zlib.gunzipSync(Buffer.from(v.gzip,'base64')).toString();assert.equal(sha(s),v.sha,p);raw['/site'+p]=s}
 for(const [p,v] of Object.entries(data.imports)){raw['/site'+p]=v.chunks.join('')}
 for(const [p,v] of Object.entries(data.extras)){raw['/site'+p]=zlib.gunzipSync(Buffer.from(v.join(''),'base64')).toString()}
 const results={};
 for(const mode of ['old','new']){
  raw['/site/city2d-crosstown.js']=data[mode];assert.equal(sha(data[mode]),data.pin[mode]);
  const tests=[];const ctx=vm.createContext({process:{env:{CITY_NATIONAL:'1'}},console:{log(){},warn(){},error(){}},performance,URL,URLSearchParams,atob,btoa,setTimeout,clearTimeout,setImmediate,structuredClone,TextEncoder,TextDecoder,crypto:crypto.webcrypto,Response,Blob});const cache=new Map();
  function mod(id){if(cache.has(id))return cache.get(id);let m;
   if(id.startsWith('node:')){let exports;
    if(id==='node:test')exports={default:(name,opts,fn)=>{if(typeof opts==='function'){fn=opts;opts={}};tests.push({name,opts,fn})}};
    else if(id==='node:assert/strict')exports={default:assert};
    else if(id==='node:fs')exports={readFileSync:u=>raw[new URL(u).pathname]};
    else if(id==='node:vm')exports={runInNewContext:vm.runInNewContext};
    else throw Error(id);
    m=new vm.SyntheticModule(Object.keys(exports),function(){for(const [k,v]of Object.entries(exports))this.setExport(k,v)},{context:ctx,identifier:id})
   }else {const name=new URL(id).pathname;assert.ok(raw[name],'missing '+name);m=new vm.SourceTextModule(raw[name],{context:ctx,identifier:id,initializeImportMeta(meta){meta.url=id}})}
   cache.set(id,m);return m}
  const link=(spec,parent)=>mod(spec.startsWith('node:')?spec:new URL(spec,parent.identifier).href);
  for(const [name,s] of Object.entries(data.tests)){const path='/tools/'+name;raw[path]=s;const m=mod('https://xile.invalid'+path);await m.link(link);await m.evaluate()}
  const rows=[];
  for(const t of tests){if(mode==='old'&&!/^R463实际6路|^实际公共活动边界|^same-document tick/.test(t.name))continue;if(t.opts.skip){rows.push({name:t.name,skip:true});continue}try{await t.fn();rows.push({name:t.name,pass:true})}catch(e){rows.push({name:t.name,pass:false,error:String(e.stack||e).slice(0,1600)})}}
  results[mode]={rows,modules:cache.size};
 }
 return results
}
module.exports={runCross};

if(require.main===module){let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>input+=d);process.stdin.on('end',()=>runCross(JSON.parse(input)).then(x=>{console.log(JSON.stringify(x,null,2));if(x.old.rows.length!==3||x.old.rows.some(r=>r.pass!==false)||x.new.rows.length!==14||x.new.rows.some(r=>r.pass!==true))process.exitCode=1},e=>{console.error(e);process.exitCode=1}))}
