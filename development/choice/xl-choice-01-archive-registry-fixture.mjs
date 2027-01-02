// Local opt-in read-only A archive provider process. No original map imports,
// no registration/write calls, no new G source catalogue implementation.
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const modulePath=process.env.XL_MAP_A_ARCHIVE_MODULE,directory=process.env.XL_MAP_A_ARCHIVE_DIRECTORY,expectedArchiveDigest=process.env.XL_MAP_A_ARCHIVE_DIGEST;
if(!modulePath||!directory||!expectedArchiveDigest)throw Error('Exact A archive module, directory and externally pinned digest required');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(modulePath)).href);
const {createPublicRegistryHttpHandler}=await import(pathToFileURL(path.join(path.dirname(path.resolve(modulePath)),'xl-map-02-a-registry-http.mjs')).href);
const registry=await openPublicRegistryArchive({directory,expectedArchiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
const stats={httpRequests:0,authorizations:0};
const handler=createPublicRegistryHttpHandler(registry,{authorize:async req=>{stats.authorizations++;return req.headers.get('authorization')==='Bearer isolated-A-owner-reader'}});
const server=createServer(async(req,res)=>{
 stats.httpRequests++;
 try{const r=await handler(new Request('http://127.0.0.1'+req.url,{method:req.method,headers:req.headers}));res.writeHead(r.status,Object.fromEntries(r.headers));res.end(r.body?Buffer.from(await r.arrayBuffer()):undefined)}
 catch{res.writeHead(500);res.end()}
});
global.gc?.();await new Promise(r=>server.listen(0,'127.0.0.1',r));
process.send?.({type:'ready',url:'http://127.0.0.1:'+server.address().port,pin:registry.pin(),summary:registry.summary(registry.pin()),memory:process.memoryUsage(),maxRssKiB:process.resourceUsage().maxRSS});
process.on('message',async m=>{
 if(m==='stats')process.send?.({type:'stats',stats,memory:process.memoryUsage(),maxRssKiB:process.resourceUsage().maxRSS});
 if(m==='stop'){await new Promise(r=>server.close(r));process.exit(0)}
});
