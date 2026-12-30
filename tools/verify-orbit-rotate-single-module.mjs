import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright');
const source=process.env.ORBIT_DEPENDENCY_ROOT||new URL('../site/',import.meta.url).pathname;
const fixture=process.env.ORBIT_PACKED_ROOT;
const manifest=JSON.parse(readFileSync(new URL('../development/map-versioning/rebuild/official/orbit-rotation-single-load-packed.json',import.meta.url),'utf8'));
const sha=x=>createHash('sha256').update(x).digest('hex');
const paths=['city2d-waypoint.js','city2d-orbit.js','city2d-projection.js'];
const apply=(s,plan,back=false)=>{for(const pair of back?[...plan].reverse():plan){const [a,b]=back?[...pair].reverse():pair;assert.equal(s.split(a).length,2);s=s.replace(a,b)}return s};
const main=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const sourceUrl=name=>main.match(new RegExp("from ['\"](\\./"+name.replace('.','\\.')+"(?:\\?[^'\"]*)?)['\"]"))?.[1];
const packedWaypoint="./city2d-waypoint.js?v=w63owner2-r149-pr71-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215";
const packedOrbit="./city2d-orbit.js?v=w63owner2-r340-xl32rail507-54fbdc7d3533-zebra-foot-4d0cf160bec8-orbitBitmap-390eb59bf059-serviceWall514-920b72a37215-twilight-r838-v1-perfocus-mask-r838-v1";
const packedProjection="./city2d-projection.js?v=w63owner2-r149-pr71";
const modes=fixture?['active','legacy']:['source'];
const data={};
for(const mode of modes){
 const records=manifest[mode];
 const next={},old={};
 for(const p of paths){
  const r=records.find(x=>x.path==='/'+p);
  if(fixture){old[p]=readFileSync(join(fixture,mode,p),'utf8');next[p]=apply(old[p],r.edits)}
  else{next[p]=readFileSync(new URL('../site/'+p,import.meta.url),'utf8');old[p]=apply(next[p],r.edits,true)}
  assert.equal(sha(old[p]),r.before);assert.equal(sha(next[p]),r.after);assert.equal(apply(next[p],r.edits,true),old[p]);
 }
 data[mode]={old,next,proof:records,urls:fixture?[packedWaypoint,packedOrbit,packedProjection]:[sourceUrl('city2d-waypoint.js'),sourceUrl('city2d-orbit.js'),'./city2d-projection.js']};
 assert(data[mode].urls.every(Boolean));
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
async function test(mode,candidate){
 let origin,reqs=[],errors=[];
 const prefix=mode==='active'?'/world63-assets/national/xl-map-02-05f56dbbb7a3b6f9ac5af2f9/':'/world63-assets/';
 const files=data[mode][candidate?'next':'old'];
 const server=createServer((req,res)=>{
   const u=new URL(req.url,origin);
   if(u.pathname==='/'){
    const urls=data[mode].urls.map(p=>prefix+p.slice(2));
    const body=`<!doctype html><meta charset="utf-8"><script type="module">const [w,o,p]=await Promise.all(${JSON.stringify(urls)}.map(x=>import(x)));const rotations=[],bearings=[],cameras=[];for(const a of [-Math.PI,-1,-.001,0,.001,1,Math.PI,Math.PI*2])for(const x of [-100,-1e-9,0,1e-10,.1,15,100])for(const y of [-33,-1e-10,0,1e-9,23]){rotations.push(o.rotate(x,y,a));for(const heading of [null,a])bearings.push(w.screenBearing(x,y,{yaw:a,heading}));}for(const a of [0,Math.PI/8,Math.PI/2,-Math.PI])for(const flat of [false,true]){const c=o.camera(a,220,310,320,480,1.25,84,91,false,0,flat);cameras.push([c.pitch,c.sx,c.sy,c.left,c.right,c.top,c.bottom,c.point(0,0),c.point(160,240),c.point(319,479),c.skyline]);}const walk=[w.walkingSegmentBearing(4,8,[[4,8],[4.01,8],[17,3]],{yaw:.4}),w.walkingSegmentBearing(1,2,[[1,2],[1,2.05]],{}),w.walkingSegmentBearing(0,0,[[1,1]],{heading:-1})];window.result={rotations,bearings,cameras,walk,shared:typeof p.rotate==='function'&&p.rotate===o.rotate};</script>`;
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(body);return;
   }
   if(!u.pathname.startsWith(prefix)){res.writeHead(404);res.end();errors.push(u.pathname);return;}
   const name=u.pathname.slice(prefix.length),path=join(source,name);
   if(!(name in files)&&!existsSync(path)){res.writeHead(404);res.end();errors.push(name);return;}
   const content=name in files?Buffer.from(files[name]):readFileSync(path);
   reqs.push({name,url:u.pathname+u.search,bytes:content.length});
   res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(content)
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 const context=await browser.newContext(),page=await context.newPage();page.on('pageerror',e=>errors.push(String(e).slice(0,200)));
 try{await page.goto(origin,{waitUntil:'load',timeout:45000});await page.waitForFunction(()=>window.result,null,{timeout:45000});
 const result=await page.evaluate(()=>window.result);assert.deepEqual(errors,[]);
 const orbitReq=reqs.filter(x=>x.name==='city2d-orbit.js');
 if(mode==='source')assert(orbitReq.length===1||!candidate&&orbitReq.length===2);else assert.equal(orbitReq.length,candidate?1:2);
 return {result,reqs: reqs.length,bytes:reqs.reduce((n,x)=>n+x.bytes,0),orbitReq,projectionReq:reqs.filter(x=>x.name==='city2d-projection.js').length};
 }catch(e){console.error(mode,candidate,errors);throw e}finally{await context.close();await new Promise(r=>server.close(r));}
}
try{for(const mode of modes){
 const old=await test(mode,false),next=await test(mode,true),o=old.result,n=next.result;assert.equal(o.shared,false);assert.equal(n.shared,true);
 delete o.shared;delete n.shared;assert.deepEqual(n,o);
 assert.equal(next.reqs,old.reqs-(old.orbitReq.length-next.orbitReq.length));assert.equal(next.projectionReq,old.projectionReq);
 console.log(JSON.stringify({mode,old:{requests:old.reqs,bytes:old.bytes,orbitCopies:old.orbitReq.length},next:{requests:next.reqs,bytes:next.bytes,orbitCopies:next.orbitReq.length},rotations:n.rotations.length,bearings:n.bearings.length,cameras:n.cameras.length,walk:n.walk.length,proof:data[mode].proof}));
}}finally{await browser.close()}
