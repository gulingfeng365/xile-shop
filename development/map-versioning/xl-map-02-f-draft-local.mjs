// Explicit loopback-only development preview runner. No site routes or
// production credential access. Synthetic local fixture authorization only.
import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {createFVisualDraftManager,createFVisualDraftHttpHandler} from './xl-map-02-f-draft-manager.mjs';
import {createFArchitectureReader} from './xl-map-02-f-architecture-review.mjs';
import {createFSceneCapacityReader} from './xl-map-02-f-scene-capacity.mjs';
import {bindFSceneRegistry} from './xl-map-02-f-scene-registry.mjs';
import {buildPublicSpaceReview} from './xl-map-02-f-public-space.mjs';
import {fDraftUIData,renderFVisualDraftUI} from './xl-map-02-f-draft-ui.mjs';
export function createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,aJournal,journalTestFault,registry=null,registryApi=null,getCurrentRegistry,capacityProvider=null,architectureProvider=null,releaseReviewProvider=null,footwayEvidenceReader=null,sourceFunctionBReader=null,sourceCoverageProvider=null,authorize}={}){
 const publicSceneReview=buildPublicSpaceReview({a,b,aBoundary,aObjects});
 const sceneRegistry=registry?bindFSceneRegistry(publicSceneReview,{registry,registryApi,getCurrentRegistry}):null;
 const sceneCapacityReader=capacityProvider?createFSceneCapacityReader(capacityProvider):null;
 const architectureReader=architectureProvider&&registry?createFArchitectureReader({...architectureProvider,registry,getCurrentRegistry}):null;
 const manager=createFVisualDraftManager({a,b,aBoundary,aObjects,delta,aEditor,aJournal,journalTestFault,publicSceneReview,sceneRegistry,sceneCapacityReader,architectureReader,readAReleaseReview:releaseReviewProvider?.readReview,readIntegrationBaseline:releaseReviewProvider?.readIntegrationBaseline,readOriginalFootwayEvidence:footwayEvidenceReader,sourceFunctionRegistry:registry?{registry,getCurrentRegistry,readOriginalBEntries:sourceFunctionBReader}:null,sourceFunctionOwners:registry?{registry,getCurrentRegistry,readC:architectureProvider?.readC,dOwners:architectureProvider?.dOwners??[],readE:sceneCapacityReader}:null,sourceCoverageProvider,authorize});
 const data=fDraftUIData({a,b,publicSceneReview}),handler=createFVisualDraftHttpHandler(manager,{sourceProvider:id=>data.districts.find(d=>d.id===id)});
 const server=http.createServer(async(req,res)=>{
  try{
   // This server is intended to bind only 127.0.0.1; enforce local socket as
   // a second guard even if caller accidentally binds another interface.
   if(req.socket.remoteAddress!=='127.0.0.1'&&req.socket.remoteAddress!=='::ffff:127.0.0.1'){res.writeHead(403);res.end();return;}
   const url=new URL(req.url,'http://127.0.0.1');
   if(req.method==='GET'&&url.pathname==='/f-engine/design-overview.json'){
    if(url.search){res.writeHead(400);res.end();return;}res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(data.navigator));return;
   }
   if(req.method==='GET'&&url.pathname.startsWith('/f-engine/')){
    const file=url.pathname.startsWith('/f-engine/site/')?url.pathname.slice('/f-engine/site/'.length):'';
    const module=url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-source-visual-export.mjs'?new URL('./xl-map-02-f-source-visual-export.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-frontage-pattern.mjs'?new URL('./xl-map-02-f-frontage-pattern.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-waterfront-source.mjs'?new URL('./xl-map-02-f-waterfront-source.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-engine-preview.mjs'?new URL('./xl-map-02-f-engine-preview.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-engine-stage.mjs'?new URL('./xl-map-02-f-engine-stage.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-microspace-design.mjs'?new URL('./xl-map-02-f-microspace-design.mjs',import.meta.url):
     url.pathname==='/f-engine/development/map-versioning/xl-map-02-f-source-clearance.mjs'?new URL('./xl-map-02-f-source-clearance.mjs',import.meta.url):
     (/^city2d-[a-z0-9.-]+\.js$/.test(file)||file==='city-lab-engine.mjs')?new URL('../../site/'+file,import.meta.url):null;
    if(!module){res.writeHead(404);res.end();return;}
    try{const data=readFileSync(module);res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'private, max-age=0, must-revalidate'});res.end(data);}
    catch{res.writeHead(404);res.end();}return;
   }
   if(url.pathname==='/'&&req.method==='GET'){
    if([...url.searchParams.keys()].some(k=>!['district','scene'].includes(k)||url.searchParams.getAll(k).length!==1)){res.writeHead(400);res.end();return;}
    const district=url.searchParams.get('district'),scene=url.searchParams.get('scene');
    if(district&&!data.districts.some(d=>d.id===district)||scene&&(!district||scene.length>160||!/^xl-map-f\/[A-Za-z0-9._:/-]+$/.test(scene))){res.writeHead(400);res.end();return;}
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});res.end(renderFVisualDraftUI(data,{initialDistrict:district,initialScene:scene}));return;
   }
   let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>16384){res.writeHead(413);res.end();return;}chunks.push(chunk);}
   const body=chunks.length?Buffer.concat(chunks):undefined;
   const response=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers,body}));
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch{res.writeHead(500);res.end('local candidate unavailable');}
 });
 server.on('close',()=>manager.close());
 server.restoreCandidate=(authority,packet,pin,options)=>manager.restore(authority,packet,pin,options);
 return server;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(!process.argv.includes('--serve'))throw Error('explicit --serve is required');
 const token=process.env.XL_MAP_F_LOCAL_FIXTURE_TOKEN;
 if(!token||token.length<12)throw Error('synthetic local fixture token required (12+ characters; not a real account)');
 const vars=['XL_MAP_A_MODULE','XL_MAP_A_BOUNDARY_MODULE','XL_MAP_A_OBJECTS_MODULE','XL_MAP_A_DELTA_MODULE','XL_MAP_A_EDITOR_MODULE','XL_MAP_A_JOURNAL_MODULE','XL_MAP_B_MODULE'];
 if(vars.some(v=>!process.env[v]))throw Error('explicit A/B owner module URLs required');
 const [a,aBoundary,aObjects,delta,aEditor,aJournal,b]=await Promise.all(vars.map(v=>import(process.env[v])));
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,aJournal,authorize:req=>req.headers.get('authorization')==='Bearer '+token});
 if(process.env.XL_MAP_F_LOCAL_HANDOFF_FILE){
  const packet=JSON.parse(readFileSync(process.env.XL_MAP_F_LOCAL_HANDOFF_FILE,'utf8'));
  await server.restoreCandidate(new Request('http://127.0.0.1/f-draft/state',{headers:{authorization:'Bearer '+token}}),packet,process.env.XL_MAP_F_LOCAL_HANDOFF_PIN,{recoverPending:process.argv.includes('--recover-pending')});
 }
 server.listen(Number(process.env.XL_MAP_F_LOCAL_PORT??0),'127.0.0.1',()=>console.log('Local candidate preview: http://127.0.0.1:'+server.address().port));
}
