import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
const sha=x=>createHash('sha256').update(x).digest('hex');
const expectedMain='ae0d845ec157620f4cd6c6c80368626e56c45a95a2f2e76cb7a551b1cf5d7386';
const expectedSociety='db51aeefbf6baff0816ec886107efb41c39e2fa5a2705947be0e77441cea8481';
const [old,out,contractPath,panelPath]=process.argv.slice(2);
const input=readFileSync(old,'utf8'),contract=readFileSync(contractPath,'utf8'),panel=readFileSync(panelPath,'utf8');
if(sha(input)!==expectedMain)throw Error('R475 exact main mismatch');
const replacements=[];
function once(s,a,b){if(!a||s.split(a).length!==2)throw Error('Main exact anchor mismatch: '+a.slice(0,160));replacements.push({before:a,after:b});return s.replace(a,()=>b)}
function packedMap(s){const m=new Map();for(const h of s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)){if(m.has(h[1]))throw Error('repeated asset '+h[1]);m.set(h[1],h[2])}return m}
const strip=contract.replace(/^export (?=(?:const|function) )/gm,'');
if(/^\s*(?:import|export) /m.test(strip))throw Error('pure contract required');
let m=input;
const end='return{serviceRoleForPath,serviceEndpoint,serviceBinding,servicePageKind};})();function qc(e)';
m=once(m,end,end.replace('function qc(e)','const _xileLifecycleContract=(()=>{'+strip+'\nreturn{lifecycleEndpoint,lifecycleBinding,lifecyclePage};})();function qc(e)'));
const route='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
m=once(m,route,route+'if(i.pathname===_xileLifecycleContract.lifecycleEndpoint){const B=_xileLifecycleContract.lifecycleBinding(o);if(!B)return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==B.uid)return cp();const M=await import("./pop-lifecycle-pilot-runtime.mjs");return await M.fetchWorld63PopulationLifecyclePilot(r,o,A2)}catch{return j0("独立人口生命周期试点暂不可用。",503)}}');
const page='let w=!1,y=!1,_xlServiceKind=null;if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);';
m=once(m,page,page.replace('_xlServiceKind=null','_xlServiceKind=null,_xlLifecyclePage=!1')+'_xlLifecyclePage=_xileLifecycleContract.lifecyclePage(p,m,D);');
const csp='${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}';
m=once(m,csp,csp+'${_xlLifecyclePage?" "+G+_xileLifecycleContract.lifecycleEndpoint:""}');
const body='if(E&&h&&_xlServiceKind)';
m=once(m,body,'if(E&&h&&_xlLifecyclePage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,\'<body data-world63-pop-lifecycle-pilot="1"\');'+body);
const prior=packedMap(input);if(prior.size!==182)throw Error('R474 asset count');
const oldSoc=gunzipSync(Buffer.from(prior.get('/city2d-society.js'),'base64')).toString('utf8');if(sha(oldSoc)!==expectedSociety)throw Error('R474 exact society mismatch');
const repoSoc=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const newHook=repoSoc.slice(repoSoc.indexOf(' const lifecyclePilotRequested='),repoSoc.indexOf(" dialog.addEventListener('close',()=>{occupationOpenKey=null});"));
function assetOnce(s,a,b){if(s.split(a).length!==2)throw Error('society anchor '+a);return s.replace(a,()=>b)}
let newSoc=assetOnce(oldSoc," dialog.addEventListener('close',()=>{occupationOpenKey=null});",newHook+" dialog.addEventListener('close',()=>{occupationOpenKey=null});");
newSoc=assetOnce(newSoc,'    appendOccupationServicePilot(box);','    appendOccupationServicePilot(box);\n    appendPopulationLifecyclePilot(box);');
const pack=s=>gzipSync(s,{level:9}).toString('base64');
m=once(m,'"/city2d-society.js":"'+prior.get('/city2d-society.js')+'"',JSON.stringify('/city2d-society.js')+':'+JSON.stringify(pack(newSoc))+','+JSON.stringify('/city2d-population-lifecycle-pilot.js')+':'+JSON.stringify(pack(panel)));
const after=packedMap(m),changed=[...prior].filter(([k,v])=>after.get(k)!==v).map(([k])=>k),added=[...after.keys()].filter(k=>!prior.has(k));
if(JSON.stringify(changed)!=='["/city2d-society.js"]'||JSON.stringify(added)!=='["/city2d-population-lifecycle-pilot.js"]'||after.size!==183)throw Error('unexpected asset changes');
const report={priorMain:sha(input),main:sha(m),priorAssets:prior.size,assets:after.size,unchanged:181,changed,added,assetHashes:{'/city2d-society.js':sha(newSoc),'/city2d-population-lifecycle-pilot.js':sha(panel)}};
writeFileSync(out,m);writeFileSync(out+'.patch.json',JSON.stringify({report,replacements}));console.log(JSON.stringify(report,null,2));
