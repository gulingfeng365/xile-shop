// Private isolated rural original-layout demonstration, read-only. No
// formal game save, access right, registered household or lazy shard mount.
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {buildRuralCandidateHouse,routeRuralCandidateHouse,ruralCandidateCursor,readRuralCandidateFloorSvg} from './xl-map-02-c-rural-journey.mjs';
import {createCandidateFloorAssetCache} from './xl-map-02-c-candidate-floor-assets.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),BASE='/xl-map-02-c-rural-demo';
const authority={candidateOnly:true,mayEnter:false,mayActivate:false,formalRestoreAuthorized:false,formalArrivalVerified:false,actualTenure:null,actualCapacity:null};
const headers={'cache-control':'no-store','content-type':'application/json; charset=utf-8','content-security-policy':"default-src 'none'; script-src 'self'; img-src data:; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",'x-content-type-options':'nosniff'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers}),deny=(reason,status=400)=>json({ok:false,reason,...authority},status);
export function createRuralDemoIndex({map,records,regions,revision,readRegistryDistrict}={}){
 const districts=new Map(regions.filter(r=>r.tier==='district').map(r=>[r.id,new Map()]));
 const seen=new Set;
 for(const x of records){if(x.review.kind!=='rural')continue;if(seen.has(x.review.door)||!districts.has(x.district))throw Error('rural source directory mismatch');seen.add(x.review.door);districts.get(x.district).set(x.review.door,x.review);}
 return {
  async readDistrict(d){
   const rows=districts.get(d);if(!rows)return null;
   const owner=typeof readRegistryDistrict==='function'?await readRegistryDistrict(d,revision):null;
   if(typeof readRegistryDistrict==='function'&&(!owner||owner.revision!==revision||typeof owner.registryDigest!=='string'))return null;
   const ids=[...rows.keys()].filter(id=>!owner||owner.rows.some(x=>x.id===id)).sort(),pin=hash([revision,d,owner?.registryDigest??'original-rural-source',ids]);
   return {district:d,revision,sourcePin:pin,rows:ids.map(id=>({id,sourceRural:true})),...authority};
  },
  readGraph(d,id){const review=districts.get(d)?.get(id);return review?buildRuralCandidateHouse(map,review):null;},
  readSvg(d,id,graph,floor){const review=districts.get(d)?.get(id);return review?readRuralCandidateFloorSvg(map,review,graph,floor):null;}
 };
}
function html(revision){return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>乡村原屋候选预览</title><style>body{font:16px sans-serif;margin:1rem;max-width:40rem}label,button{display:block;margin:.4rem 0}select,input{max-width:100%;font:inherit}#frame{position:relative;width:min(100%,36rem)}#svg{display:block;width:100%;height:auto}#marker{position:absolute;width:12px;height:12px;border-radius:50%;background:#c33;transform:translate(-50%,-50%);pointer-events:none}#status{white-space:pre-wrap}</style><body data-revision="'+revision.replace(/[^\w.:-]/g,'')+'"><h1>乡村原屋候选预览</h1><p>保留整屋旧地址；卧室、楼层与床点不是独立产权。未正式入户或恢复存档。</p><label>区<input id="district"></label><button id="load">读取公开原屋</button><label>原屋<select id="house"></select></label><button id="open">打开授权原屋候选</button><label>楼层<select id="floor"></select></label><button id="preview">预览该层</button><div id="frame"><img id="svg" alt="原屋候选平面"><div id="marker" hidden></div></div><label>候选目标<select id="stop"></select></label><button id="route">规划到目标</button><button id="advance">下一候选步骤</button><button id="outside">返回原户外门</button><pre id="status" role="status"></pre><script type="module" src="'+BASE+'/client.mjs"></script></body></html>';}
export function createRuralDemoHandler({revision,index,authorize,clientSource,secret=randomBytes(32),maxGraphs=8}={}){
 if(typeof revision!=='string'||typeof index?.readDistrict!=='function'||typeof index?.readGraph!=='function'||typeof index?.readSvg!=='function'||typeof authorize!=='function'||typeof clientSource!=='string'||!Buffer.isBuffer(secret)||secret.length<32||!Number.isSafeInteger(maxGraphs)||maxGraphs<1||maxGraphs>32)throw Error('rural isolated demo dependencies required');
 const graphs=new Map(),assets=createCandidateFloorAssetCache({maxResident:8});let hits=0,misses=0;
 const h=s=>createHmac('sha256',secret).update(s).digest('base64url'),seal=v=>{const b=Buffer.from(JSON.stringify(v)).toString('base64url');return b+'.'+h(b);},unseal=r=>{try{if(typeof r!=='string'||r.length>8192)return null;const [b,s,z]=r.split('.'),a=Buffer.from(s??''),c=Buffer.from(h(b));return !z&&a.length===c.length&&timingSafeEqual(a,c)?JSON.parse(Buffer.from(b,'base64url').toString()):null;}catch{return null;}};
 async function context(request,b){
  if(!/^road-\d+$/.test(b.house??'')||typeof b.district!=='string')return null;
  const permit=await authorize(request,{district:b.district,house:b.house,revision});if(permit?.allowed!==true||typeof permit.scope!=='string'||!permit.scope)return null;
  const d=await index.readDistrict(b.district);if(!d?.rows.some(x=>x.id===b.house))return null;
  const scope=h('rural-scope:'+permit.scope),k=JSON.stringify([b.house,d.sourcePin,scope]);
  for(const old of graphs.keys()){const [id,pin]=JSON.parse(old);if(id===b.house&&pin!==d.sourcePin)graphs.delete(old);}
  let graph=graphs.get(k);if(graph){hits++;graphs.delete(k);graphs.set(k,graph);}else{misses++;graph=await index.readGraph(b.district,b.house);if(!graph?.graphDigest)return null;graphs.set(k,graph);while(graphs.size>maxGraphs)graphs.delete(graphs.keys().next().value);}
  const token=n=>h('rural-selector:'+scope+':'+d.sourcePin+':'+graph.graphDigest+':'+n.id),selectors=new Map(graph.nodes.filter(n=>['bed','bedroom','fixture','original-outdoor-marker'].includes(n.kind)).map(n=>[token(n),n]));
  return {graph,scope,sourcePin:d.sourcePin,selectors,district:b.district,house:b.house};
 }
 function state(c,route,cursor){
  const s=ruralCandidateCursor(c.graph,route,cursor);if(s.status==='blocked')return null;
  const n=s.current,f=c.graph.floorEvidence.find(q=>q.floor===n.floor),p=f&&mark(f,n.point);
  return {ok:true,cursor:s.cursor,complete:s.complete,kind:n.kind,floor:n.floor,label:n.label??n.kind,marker:p??null,originalDoorPoint:n.kind==='original-outdoor-marker'?n.point:null,nextKind:s.nextKind,receipt:seal({scope:c.scope,pin:c.sourcePin,graph:c.graph.graphDigest,house:c.house,district:c.district,from:route.from,to:route.to,routeDigest:route.routeDigest,cursor}),...authority};
 }
 function restore(c,receipt){const p=unseal(receipt);if(!p||p.scope!==c.scope||p.pin!==c.sourcePin||p.graph!==c.graph.graphDigest||p.house!==c.house||p.district!==c.district)return null;const r=routeRuralCandidateHouse(c.graph,{from:p.from,to:p.to});return r.routeDigest===p.routeDigest&&state(c,r,p.cursor)?{route:r,cursor:p.cursor}:null;}
 function mark(f,p){const x=(p[0]-f.box[0])*f.width/f.box[2],y=(p[1]-f.box[1])*f.depth/f.box[3];return {x:(x+5)/(f.width+10)*100,y:(y+24)/(f.depth+30)*100};}
 const handler=async request=>{try{
  const url=new URL(request.url),name=url.pathname.slice(BASE.length);if(!url.pathname.startsWith(BASE))return deny('not-found',404);
  if(request.method==='GET'&&name==='')return new Response(html(revision),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  if(request.method==='GET'&&name==='/client.mjs')return new Response(clientSource,{headers:{...headers,'content-type':'text/javascript; charset=utf-8'}});
  if(request.method==='GET'&&name==='/district'){if(url.searchParams.get('revision')!==revision)return deny('rural-source-changed',409);const d=await index.readDistrict(url.searchParams.get('district'));return d?json({ok:true,...d}):deny('rural-district-unavailable',404);}
  if(request.method!=='POST'||!['/house','/floor','/route','/advance','/resume'].includes(name))return deny('not-found',404);
  const text=await request.text();if(text.length>12000)return deny('oversized',413);const b=JSON.parse(text);if(b.revision!==revision)return deny('rural-source-changed',409);
  const c=await context(request,b);if(!c)return deny('rural-candidate-context-required',403);
  const outside=[...c.selectors].find(([,n])=>n.kind==='original-outdoor-marker');
  if(name==='/house')return json({ok:true,sourcePin:c.sourcePin,graphDigest:c.graph.graphDigest,oldWholeHouseKey:c.graph.oldWholeHouseKey,floors:c.graph.verifiedFloors,outside:outside?.[0]??null,...authority});
  if(b.sourcePin!==c.sourcePin||b.graphDigest!==c.graph.graphDigest)return deny('rural-source-changed',409);
  if(name==='/floor'){
   const f=c.graph.floorEvidence.find(x=>x.floor===b.floor);if(!f)return deny('rural-floor-unverified');
   const stops=[...c.selectors].filter(([,n])=>n.floor===b.floor).map(([selector,n])=>({selector,kind:n.kind,label:n.label,marker:mark(f,n.point)}));
   if(!b.showSvg)return json({ok:true,floor:b.floor,stops,svg:null,...authority});
   const a=await assets.read({scopeDigest:c.scope,sourcePinDigest:c.sourcePin,building:c.house,floor:b.floor,ifAssetDigest:b.ifAssetDigest},()=>index.readSvg(c.district,c.house,c.graph,b.floor));
   return a?json({ok:true,floor:b.floor,stops,...a,...authority}):deny('rural-svg-unavailable',404);
  }
  if(name==='/route'){
   const target=c.selectors.get(b.target),prior=b.receipt?restore(c,b.receipt):null;
   if(!target||b.receipt&&(!prior||prior.cursor!==prior.route.steps.length))return deny('rural-route-or-cursor-unverified',409);
   const from=prior?.route.to??outside?.[1].id,route=routeRuralCandidateHouse(c.graph,{from,to:target.id});
   return route.routeDigest?json(state(c,route,0)):deny('rural-route-unavailable',409);
  }
  const prior=restore(c,b.receipt);if(!prior)return deny('rural-cursor-unverified',409);
  if(name==='/resume')return json(state(c,prior.route,prior.cursor));
  if(b.expectedCursor!==prior.cursor||prior.cursor>=prior.route.steps.length)return deny('rural-cursor-changed',409);
  return json(state(c,prior.route,prior.cursor+1));
 }catch{return deny('rural-read-unavailable',503);}};
 handler.metrics=()=>({graphHits:hits,graphMisses:misses,residentGraphs:graphs.size,assets:assets.metrics()});return handler;
}
