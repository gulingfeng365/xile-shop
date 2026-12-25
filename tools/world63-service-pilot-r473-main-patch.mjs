// Offline exact R473 Worker patch: two fixed explicitly authorized service
// endpoints use an additional lazy module. Teacher module is not touched.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const r473MainHash='ead0995ccb8a53482a05605dc31155ee6fc7da80748aa15e95afe5eace541c36';
export const r473SocietyHash='7736a25dc8e153dc6db243b2398c3b376bd5d73d53f79ba77e96a31ec97ef5e5';
function once(s,a,b){if(!a||s.split(a).length!==2)throw Error('main exact anchor absent/ambiguous: '+a.slice(0,120));return s.replace(a,()=>b)}
const teacher='const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});function qc(e)';
const ownerRoute='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
const oldPage='let w=!1,y=!1;if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;y=f&&D8(m,D);let v=await m2(m);w=c&&await Bh(m,D,v)}catch{return d4()}';
const oldCSP='${p.searchParams.get("pop-pilot")==="1"&&m?.WORLD63_POP_PILOT_ACTIVE==="isolated-nonplayer-v1"?" "+G+"/api/world/world63/pop-pilot":""}`';
const oldBody='return E&&w&&h&&(E=(await new Response(E).text()).replace(/<body(?=\\s)/,"<body data-world63-coast-pilot")),new Response(E';
function packedMap(s){const m=new Map();for(const h of s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)){if(m.has(h[1]))throw Error('repeated asset '+h[1]);m.set(h[1],h[2]);}return m;}
const fullNames=['/city2d-occupation-service-pilot.js','/city2d-occupation-clinic-pilot.js','/city2d-occupation-cleaning-pilot.js'];
export function patchR473ServiceMain(input,contract,{assets=null,expectedMain=r473MainHash}={}){
 if(sha(input)!==expectedMain||input.includes('_xileServicePilotContract'))throw Error('active main mismatch or already patched');
 const replacements=[];const replace=(text,before,after)=>{replacements.push({before,after});return once(text,before,after)};
 if(!contract.includes('function serviceBinding')||!contract.includes('function serviceRoleForPath')||!contract.includes('function servicePageKind')||/^\s*import /m.test(contract))throw Error('expected pure fixed-service contract');
 const c=contract.replace(/^export (?=(?:const|function) )/gm,'');if(/^\s*export /m.test(c))throw Error('unexpected pure contract export');
 let main=replace(input,teacher,'const _xileProtectedPopPilot=_xileCreatePopPilotGateway({authorize:A2});const _xileServicePilotContract=(()=>{\n'+c+'\nreturn{serviceRoleForPath,serviceEndpoint,serviceBinding,servicePageKind};})();function qc(e)');
 main=replace(main,ownerRoute,ownerRoute+'const _xlRole=_xileServicePilotContract.serviceRoleForPath(i.pathname);if(_xlRole){const _xlBinding=_xileServicePilotContract.serviceBinding(o,_xlRole);if(!_xlBinding)return cp();try{const _xlUid=await A2(r,o);if(typeof _xlUid!=="string"||_xlUid!==_xlBinding.uid)return cp();const _xlModule=await import("./pop-service-pilot-runtime.mjs");return await _xlModule.fetchWorld63OccupationServicePilot(r,o,A2)}catch{return j0("独立职业服务试点暂不可用。",503)}}');
 main=replace(main,oldPage,'let w=!1,y=!1,_xlServiceKind=null;if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);y=f&&D8(m,D);let v=await m2(m);w=c&&await Bh(m,D,v)}catch{return d4()}');
 main=replace(main,oldCSP,oldCSP.slice(0,-1)+'${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}`');
 main=replace(main,oldBody,'if(E&&h&&_xlServiceKind)E=(await new Response(E).text()).replace(/<body(?=\\s)/,\'<body data-world63-pop-service-pilot="\'+_xlServiceKind+\'"\');'+oldBody);
 const prior=packedMap(input);
 if(prior.size!==179)throw Error('actual R473 asset count changed');
 const oldSociety=gunzipSync(Buffer.from(prior.get('/city2d-society.js'),'base64'));
 if(sha(oldSociety)!==r473SocietyHash)throw Error('actual R473 society asset changed');
 const assetHashes={};
 if(assets){
  const society=assets['/city2d-society.js'];if(typeof society!=='string'||!society.includes('appendOccupationServicePilot'))throw Error('missing explicit society hook');
  for(const name of fullNames)if(typeof assets[name]!=='string'||!assets[name].length||prior.has(name))throw Error('missing or occupied service asset '+name);
  const pack=s=>gzipSync(s,{level:9}).toString('base64');
  const oldEntry='"/city2d-society.js":"'+prior.get('/city2d-society.js')+'"';
  const newEntries=['/city2d-society.js',...fullNames].map(name=>{assetHashes[name]=sha(assets[name]);return JSON.stringify(name)+':'+JSON.stringify(pack(assets[name]))}).join(',');
  main=replace(main,oldEntry,newEntries);
 }
 const after=packedMap(main),changed=[...prior].filter(([k,v])=>after.get(k)!==v).map(([k])=>k),added=[...after.keys()].filter(k=>!prior.has(k));
 if(JSON.stringify(changed)!==JSON.stringify(assets?['/city2d-society.js']:[])||JSON.stringify(added)!==JSON.stringify(assets?fullNames:[])||after.size!==prior.size+(assets?3:0))throw Error('unexpected static delta');
 for(const [name,digest] of Object.entries(assetHashes))if(sha(gunzipSync(Buffer.from(after.get(name),'base64')))!==digest)throw Error('packed asset verification failed '+name);
 return {main,replacements,report:{priorMain:sha(input),main:sha(main),pureContract:sha(contract),priorAssets:prior.size,assets:after.size,unchanged:prior.size-changed.length,changed,added,assetHashes,teacherCodeChanged:false,serviceLazyImport:true}};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 const [old,out,contract,society,shared,clinic,cleaning]=process.argv.slice(2);if(!old||!out||!contract)throw Error('usage: node tool old-worker.mjs new-worker.mjs contract.mjs [society.js shared.js clinic.js cleaning.js]');
 const assets=society?Object.fromEntries(['/city2d-society.js',...fullNames].map((name,i)=>[name,readFileSync([society,shared,clinic,cleaning][i],'utf8')])):null;
 const result=patchR473ServiceMain(readFileSync(old,'utf8'),readFileSync(contract,'utf8'),{assets});writeFileSync(out,result.main);writeFileSync(out+'.patch.json',JSON.stringify({report:result.report,replacements:result.replacements}));console.log(JSON.stringify(result.report,null,2));
}
