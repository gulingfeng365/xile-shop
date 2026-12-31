// Narrow exact Worker patch for independent scoped cab pilot. No deployment.
import {createHash} from 'node:crypto';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';import {resolve} from 'node:path';
const [input,output,expected,extract,deltaPath,aux]=process.argv.slice(2);
const sha=v=>createHash('sha256').update(v).digest('hex'),before=readFileSync(input,'utf8');
if(sha(before)!==expected||!extract||!aux)throw Error('wrong exact artifact');
const src=p=>readFileSync(resolve(p),'utf8');
const helper='function _xlCabPilotPage(e,uid){if(e?.XL32_CAB_PILOT!=="isolated-v1"||!e.XL32_CAB_PILOT_DB?.prepare||typeof e.XL32_CAB_PILOT_SCOPE!=="string")return false;try{const q=JSON.parse(e.XL32_CAB_PILOT_SCOPE);return q&&Object.keys(q).length===4&&q.uid===uid&&typeof q.cid==="string"&&q.cid.length>0&&typeof q.pilotUid==="string"&&q.pilotUid.length>0&&Number.isSafeInteger(q.generation)&&q.generation>0}catch{return false}}';
const edits=[
 ['function Dc(e,{api:',helper+'function Dc(e,{api:'],
 ['let _xlCatalogPage=!1;if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;','let _xlCatalogPage=!1,_xlCabPage=!1;if(h)try{let D=await A2(u,m);if(typeof D!="string")return D;_xlCabPage=_xlCabPilotPage(m,D);'],
 ['${_xlLifecyclePage?" "+G+_xileLifecycleContract.lifecycleEndpoint:""}', '${_xlLifecyclePage?" "+G+_xileLifecycleContract.lifecycleEndpoint:""}${_xlCabPage?" "+G+"/api/world/world63/cab-pilot":""}'],
 ['if(E&&h&&_xlLifecyclePage)', 'if(E&&h&&_xlCabPage)E=(await new Response(E).text()).replace(/<body(?=\\s)/,"<body data-world63-cab-pilot");if(E&&h&&_xlLifecyclePage)'],
 ['if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);',
  'if(i.pathname==="/api/world/world63/cab-pilot"){if(o.XL32_CAB_PILOT!=="isolated-v1"||!o.XL32_CAB_PILOT_DB?.prepare)return cp();try{const M=await import("./cab-pilot-runtime.mjs");return await M.fetchCabPilot(r,o,{authorize:A2})}catch{return j0("独立叫车服务暂不可用",503)}}if(i.pathname==="/api/world/world63/pop-pilot")return _xileProtectedPopPilot(r,o);']
];
let server=before;const delta=[];
for(const [old,next] of edits){if(server.split(old).length!==2||before.split(old).length!==2)throw Error('server anchor '+old);delta.push({offset:before.indexOf(old),old,next});server=server.replace(old,()=>next)}
const assets=new Map([...before.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]]));
const map='/city2d.js',html='/open-world.html',unpack=k=>gunzipSync(Buffer.from(assets.get(k),'base64')).toString('utf8');
const mapOld=unpack(map),htmlOld=unpack(html),sourceMap=src('site/city2d.js');
const insert=sourceMap.slice(sourceMap.indexOf('// Default-off dedicated pilot.'),sourceMap.indexOf("document.addEventListener('visibilitychange',invalidateTravel);"));
if(!insert.startsWith('// Default-off dedicated pilot.')||!insert.includes('installCabPilotMap'))throw Error('source hook');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('map anchor '+a);return s.replace(a,()=>b)};
let mapNew="import {installCabPilotMap} from './city2d-cab-pilot-host.js';\n"+mapOld;
mapNew=once(mapNew,"let cab,perspective,trainRide,passage,drawingLandscape=false;","let cab,perspective,trainRide,passage,drawingLandscape=false,cabPilotMap=null;");
mapNew=once(mapNew,"const manual=streetMovementInput(stick,down).some(Boolean);","if(cabPilotMap){cabPilotMap.tick();if(cabPilotMap.riding()){draw(t);last=t;queueMainFrame();return}}\n const manual=streetMovementInput(stick,down).some(Boolean);");
mapNew=once(mapNew,"   if(silverRide||coastRide||streetTramRide)return;","   if(silverRide||coastRide||streetTramRide||cabPilotMap?.riding())return;");
const drawStart=sourceMap.indexOf("if(!indoor()&&cabPilotMap?.frame()?.vehicle){"),drawEnd=sourceMap.indexOf("if(roadsideChecks.size)drawRoadChecks(actors,ctx,performance.now());",drawStart);
if(drawStart<0||drawEnd<0)throw Error('draw hook');
mapNew=once(mapNew,"if(roadsideChecks.size)drawRoadChecks(actors,ctx,performance.now());",sourceMap.slice(drawStart,drawEnd)+"if(roadsideChecks.size)drawRoadChecks(actors,ctx,performance.now());");
mapNew=once(mapNew,"const canPlanAtFeet=()=>!!world&&!indoor()","const canPlanAtFeet=()=>!!world&&!cabPilotMap?.riding()&&!indoor()");
mapNew=once(mapNew,"function invalidateTravel(){travelEpoch++}","function invalidateTravel(){travelEpoch++}\n"+insert);
const names=['city2d-cab-pilot-host.js','city2d-cab-dispatch.js','city2d-cab-route.js','city2d-cab-panel.js','city2d-cab-map-frame.js','city2d-cab-road-proof.js'].map(n=>'/'+n);
const added=new Map(names.map(k=>{if(assets.has(k))throw Error('already present '+k);return [k,src('site'+k)]}));
const suffix='cab-pilot516-'+sha(mapNew+[...added.values()].join('')).slice(0,12);
const version=s=>s.replace(/(\.\/city2d-cab-(?:pilot-host|dispatch|route|panel|map-frame|road-proof)\.js)(?=["'])/g,'$1?v='+suffix);
mapNew=version(mapNew);
for(const [k,v] of added)added.set(k,version(v));
const htmlNew=htmlOld.replace(/city2d\.js\?v=[\w.-]+(?=["'])/g,m=>m+'-'+suffix);
if(htmlNew===htmlOld)throw Error('html cache anchor');
let out=server;
const records=[[map,mapNew],[html,htmlNew]];
for(const [k,v] of records){const old=JSON.stringify(k)+':'+JSON.stringify(assets.get(k)),next=JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64'));if(out.split(old).length!==2)throw Error('asset anchor');delta.push({offset:before.indexOf(old),old,next});out=out.replace(old,()=>next)}
const newText=[...added].map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(gzipSync(v,{level:9}).toString('base64'))+',').join('');
const anchor=JSON.stringify('/city2d-cab.js')+':';
if(out.split(anchor).length!==2)throw Error('cab asset anchor');delta.push({offset:before.indexOf(anchor),old:anchor,next:newText+anchor});out=out.replace(anchor,()=>newText+anchor);
let rebuilt=before;
for(const e of delta.sort((a,b)=>b.offset-a.offset)){if(rebuilt.slice(e.offset,e.offset+e.old.length)!==e.old)throw Error('range');rebuilt=rebuilt.slice(0,e.offset)+e.next+rebuilt.slice(e.offset+e.old.length)}
if(rebuilt!==out)throw Error('delta mismatch');
reverse: {let back=out;for(const e of delta.slice().reverse()){if(back.slice(e.offset,e.offset+e.next.length)!==e.next)throw Error('inverse range');back=back.slice(0,e.offset)+e.old+back.slice(e.offset+e.next.length)}if(back!==before)throw Error('inverse mismatch')}
const packed=new Map([...out.matchAll(/"(\/[\w.-]+)":"([A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));
if(packed.size!==assets.size+added.size||[...assets].some(([k,v])=>![map,html].includes(k)&&packed.get(k)!==v))throw Error('unrelated static change');
mkdirSync(extract,{recursive:true});for(const [k,v] of packed)writeFileSync(resolve(extract,k.slice(1)),gunzipSync(Buffer.from(v,'base64')));
writeFileSync(output,out,{flag:'wx'});const manifest={source:expected,target:sha(out),auxiliary:{name:'cab-pilot-runtime.mjs',sha:sha(readFileSync(aux))},staticUnchanged:assets.size-2,staticChanged:records.map(([k,v])=>({name:k,old:sha(unpack(k)),new:sha(v)})),added:names,serverEdits:edits.length,suffix};
writeFileSync(deltaPath,JSON.stringify({...manifest,offsetEncoding:'UTF-16',delta:delta.map(({offset,old,next})=>({offset,length:old.length,oldSha256:sha(old),next}))})+'\n',{flag:'wx'});
console.log(JSON.stringify(manifest,null,2));
