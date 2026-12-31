import {fixture} from './isolated.mjs';
// Ephemeral workerd and D1. No deployed worker credentials, sites or data.
// USAGE: WORKER_BUILD_TOOLS=... node official/workerd.mjs REVIEW_ROOT
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {Miniflare}=createRequire(resolve(process.env.WORKER_BUILD_TOOLS??import.meta.dirname,'package.json'))('miniflare');
const root=resolve(process.argv[2]);
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=k=>readFileSync(join(root,k.replace(/^worker-r912\//,(process.env.WORKER_ARTIFACT??'worker-r912')+'/')));
const bundle=JSON.parse(read('worker-r912/handoff.json'));
const {pin,prefix}=bundle;
const approved=sha('isolated-activation');
const tag=sha(read('worker-r912/handoff.json'));
const origin='https://xn--fjqs1p.shop';
const cfg={bundle,bundleDigest:tag,releaseDigest:approved,names:read('places.b64').toString(),prior:[],patched:{}};
const entry=`import {attachNational} from "./scene.mjs";
const prior={async fetch(req){return new Response('<html data-nation="63"><head><link href="/world63-assets/city2d.css"><link href="/world63-assets/city2d-build.css"></head><body data-world63-owner-play><script src="/world63-assets/city2d.js"></script></body></html>',{headers:{"Content-Type":"text/html","Content-Security-Policy":"default-src 'none'; script-src 'self'; connect-src https://xn--fjqs1p.shop/api/world/"}})}};
export default attachNational(prior,{...${JSON.stringify(cfg)},readRelease:()=>"${approved}"});`;
const clock={motionMs:1200,worldMs:24000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:3};
let requests=0;
const mf=new Miniflare({
 modules:[{type:'ESModule',path:'index.mjs',contents:entry},
  {type:'ESModule',path:'scene.mjs',contents:read('scene.mjs').toString()}],
 compatibilityDate:'2026-07-01',host:'127.0.0.1',port:0,verbose:false,
 outboundService:()=>new Response(null,{status:403}),
 bindings:{SOCIETY:'enabled',WORLD63_DUAL_PHASE:'cutover-v1'},d1Databases:['XILE_DB'],
 serviceBindings:{
  WORLD_CLOCK:()=>Response.json(clock),
  XL_MAP_296_ASSETS:req=>{
   const key=new URL(req.url).pathname.slice(prefix.length);
   if(!bundle.resources.some(r=>r.path===key))return new Response(null,{status:404});
   requests++;return new Response(read('worker-r912/map/'+key));
  }
 }
});
try{
 const db=await mf.getD1Database('XILE_DB');
 for(const sql of fixture.split(';'))if(sql.trim())await db.prepare(sql).run();
 await db.prepare(readFileSync(new URL('./journeys.sql',import.meta.url),'utf8')).run();
 const user='isolated-test-user',secret='isolated-map-session';
 await db.prepare('INSERT INTO users VALUES(?)').bind(user).run();
 await db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(sha(secret),user,'2099-01-01T00:00:00Z').run();
 await db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)')
  .bind('people',user,JSON.stringify({cid:'fictional-life',generation:1}),4).run();
 const headers={Cookie:'__Host-xile_session='+secret,'If-Match':'"'+pin.manifestDigest+'"',Origin:origin,'Content-Type':'application/json'};
 const call=async(path,body)=>{
  const now=Date.now();
  const r=await mf.dispatchFetch(origin+path,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  console.log(path.split('/').at(-1),r.status,Date.now()-now+'ms',requests+' assets');
  assert.equal(r.status,200);return r;
 };
 const page=await call('/open-world');
 assert((await page.text()).includes('nationalMapBinding'));
 const api=async (action,body)=>(await call(prefix+'scene/'+action,body)).json();
 const p=await api('pose');
 assert(p.ok&&p.journey.ok);
 assert.equal(p.pose.seq,0);
 assert.deepEqual((await api('pose')).pose,p.pose);
 const k='xlb-yd-jc-01-village-0235-1s';
 assert.equal((await api('search',{term:k})).rows[0].id,k);
 assert((await api('search',{term:'学校'})).rows.length>0);
 assert.equal((await api('guide',{door:k})).door,k);
 assert.equal((await api('pose')).guide,k);
 assert.equal((await mf.dispatchFetch(origin+prefix+'scene/pose')).status,401);
 assert.equal((await db.prepare('SELECT count(*) n FROM world63_map_journeys_v1').first()).n,1);
 console.log('verified in isolated workerd');
}finally{await mf.dispose()}
