// Exact hash-gated additive patch. Accepts post-lifecycle host as well as R475.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {integrateRetailSocietyHook} from './world63-retail-host-hook.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const [old,out,expectedMain,expectedSociety]=process.argv.slice(2);
const input=readFileSync(old,'utf8'),panel=readFileSync(new URL('../site/city2d-occupation-retail-pilot.js',import.meta.url),'utf8'),gateway=readFileSync(new URL('../development/society/world63-occupation-retail-gateway.mjs',import.meta.url),'utf8');
if(!expectedMain||!expectedSociety||sha(input)!==expectedMain)throw Error('exact prior main required');
if(input.includes('_xileRetailContract'))throw Error('retail already present');
const replacements=[];
function once(s,a,b){if(!a||s.split(a).length!==2)throw Error('host exact anchor '+a.slice(0,120));replacements.push({before:a,after:b});return s.replace(a,()=>b);}
function assetOnce(s,a,b){if(s.split(a).length!==2)throw Error('asset exact anchor '+a);return s.replace(a,()=>b)}
function packedMap(s){const m=new Map();for(const h of s.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)){if(m.has(h[1]))throw Error('repeated asset '+h[1]);m.set(h[1],h[2])}return m}
const gate=gateway.slice(gateway.indexOf('export function retailBinding'),gateway.indexOf('function shared(')).replace(/^export /gm,'');
if(!gate.includes("POP_LIFECYCLE_DB")||!gate.includes("POP_MARKET_PILOT_DB")||!gate.includes("pop-market-pilot"))throw Error('unexpected gateway guard');
const contract='const m={pilotId:"trial-retail-city1",epoch:"synthetic.pop.retail.city1.v1"},mode="isolated-nonplayer-v1";\n'+gate+'\nreturn{retailBinding,retailPage};';
let m=input,anchor='function qc(e)';
m=once(m,anchor,'const _xileRetailContract=(()=>{'+contract+'})();'+anchor);
anchor='if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);';
m=once(m,anchor,anchor+'if(i.pathname==="/api/world/world63/pop-retail-pilot"){if(!_xileRetailContract.retailBinding(o))return cp();try{const U=await A2(r,o);if(typeof U!=="string"||U!==o.WORLD63_POP_RETAIL_UID)return cp();const M=await import("./pop-retail-pilot-runtime.mjs");return await M.createProtectedRetailPilot({authorize:A2})(r,o)}catch{return j0("独立收银员试点暂不可用。",503)}}');
anchor='let w=!1,y=!1,';
m=once(m,anchor,'let w=!1,y=!1,_xlRetailPage=!1,');
anchor='_xlServiceKind=_xileServicePilotContract.servicePageKind(p,m,D);';
m=once(m,anchor,anchor+'_xlRetailPage=_xileRetailContract.retailPage(p,m,D);');
anchor='${_xlServiceKind?" "+G+_xileServicePilotContract.serviceEndpoint(_xlServiceKind):""}';
m=once(m,anchor,anchor+'${_xlRetailPage?" "+G+"/api/world/world63/pop-retail-pilot":""}');
anchor='if(E&&h&&_xlServiceKind)';
m=once(m,anchor,'if(E&&h&&_xlRetailPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,\'<body data-world63-pop-retail-pilot="1"\');'+anchor);
const prior=packedMap(input),oldSoc=gunzipSync(Buffer.from(prior.get('/city2d-society.js'),'base64')).toString('utf8');
if(sha(oldSoc)!==expectedSociety)throw Error('exact society mismatch');
const soc=integrateRetailSocietyHook(oldSoc),name='/city2d-occupation-retail-pilot.js',pack=s=>gzipSync(s,{level:9}).toString('base64');
if(prior.has(name))throw Error('existing retail UI');
const readAsset=k=>gunzipSync(Buffer.from(prior.get(k),'base64')).toString('utf8');
const city=readAsset('/city2d.js'),html=readAsset('/open-world.html');
const cityMatches=[...city.matchAll(/(city2d-society\.js\?v=)([A-Za-z0-9_.-]+)/g)];
const htmlMatches=[...html.matchAll(/(city2d\.js\?v=)([A-Za-z0-9_.-]+)/g)];
if(cityMatches.length!==1||htmlMatches.length!==1)throw Error('cache version anchor mismatch');
const newCity=assetOnce(city,cityMatches[0][0],cityMatches[0][0]+'-pop-retail-v1');
const newHtml=assetOnce(html,htmlMatches[0][0],htmlMatches[0][0]+'-pop-retail-v1');
for(const [asset,content,addition] of [['/city2d-society.js',soc,','+JSON.stringify(name)+':'+JSON.stringify(pack(panel))],['/city2d.js',newCity,''],['/open-world.html',newHtml,'']]){
 anchor=JSON.stringify(asset)+':'+JSON.stringify(prior.get(asset));
 m=once(m,anchor,JSON.stringify(asset)+':'+JSON.stringify(pack(content))+addition);
}
const after=packedMap(m),changed=[...prior].filter(([k,v])=>after.get(k)!==v).map(([k])=>k),added=[...after.keys()].filter(k=>!prior.has(k));
if(changed.length!==3||!['/city2d-society.js','/city2d.js','/open-world.html'].every(k=>changed.includes(k))||JSON.stringify(added)!==JSON.stringify([name])||after.size!==prior.size+1)throw Error('unexpected asset delta');
const report={priorMain:sha(input),main:sha(m),priorAssets:prior.size,assets:after.size,unchanged:prior.size-3,changed,added,assetHashes:{'/city2d-society.js':sha(soc),'/city2d.js':sha(newCity),'/open-world.html':sha(newHtml),[name]:sha(panel)}};
writeFileSync(out,m);writeFileSync(out+'.patch.json',JSON.stringify({report,replacements}));console.log(JSON.stringify(report));
