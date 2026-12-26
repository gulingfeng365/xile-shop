import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {sandbox,guest} from '../development/society/preview.mjs';
import {composeJunctions} from './world63-junctions-compose.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex'),[basePath,candidatePath]=process.argv.slice(2).map(x=>resolve(x));
const prior=readFileSync(basePath,'utf8'),candidate=readFileSync(candidatePath,'utf8'),manifest=JSON.parse(readFileSync(candidatePath.replace(/\.mjs$/,'.manifest.json'),'utf8'));
assert.equal(sha(prior),manifest.prior);assert.equal(sha(candidate),manifest.main);assert.equal(composeJunctions(prior,manifest.prior).main,candidate);
const audited=[[9397,11584,-1],[9402,11582,1],[9432,11584,-1],[9437,11582,1],[9467,11584,-1],[9402,11597,-1],[9407,11595,1],[9437,11597,-1],[9442,11595,1],[8317,10885,-1],[8347,10885,1],[8352,10885,-1],[8357,10883,1],[8342,10901,-1],[8347,10899,1],[8377,10901,-1],[8382,10899,1]];
// These test-only exports do not change either production candidate or source.
const makeServer=async(path,s)=>{
 const f=path+'.test-export.mjs';writeFileSync(f,s+'\nexport const auditMap=(year)=>w2(b2(g2(0)),year,()=>{}); export {g9 as auditRoad};\n');
 const result=await import(pathToFileURL(f));rmSync(f);return result
};
const a=await makeServer(basePath,prior),b=await makeServer(candidatePath,candidate);
const assets=new Map([...candidate.matchAll(/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],m[2]])),dir=mkdtempSync(join(tmpdir(),'junction-http-'));
const env=sandbox();
Object.assign(env,{SOCIETY:"enabled",WORLD63_OWNER_ROLLOUT:"owner-approved-v1",WORLD63_DUAL_PHASE:"cutover-v1",WORLD_CLOCK:{fetch:()=>Response.json({worldMs:0,motionMs:0,paused:false,rate:1.5,revision:1,protocol:"world63-dual-phase-v1"})}});
try{
 const u=await guest(env.db,100),{default:app}=await import(pathToFileURL(candidatePath));
 const base='https://junction-proof.invalid',headers={cookie:'__Host-xile_session='+u.token,Origin:base,'X-Xile-Map-Mode':'national-63'};
 for(const [name,data] of assets)writeFileSync(join(dir,name.slice(1)),gunzipSync(Buffer.from(data,'base64')));
 const {expand}=await import(pathToFileURL(join(dir,'city2d-roam.js'))),
  {region,simulate,width,originY}=await import(pathToFileURL(join(dir,'city2d-region.js'))),
  {onRoad,roadCenter}=await import(pathToFileURL(join(dir,'city2d-streets.js'))),
  {localLane,blockKey}=await import(pathToFileURL(join(dir,'city2d-grid.js')));
 let checked=0,explicitWorks=0;
 for(const year of [0,12]){
  const old=a.auditMap(year),server=b.auditMap(year),client=expand(region(simulate(0)),year,()=>{});
  const get=(m,i,j)=>m.at(i*width,originY(j));
  for(const [i,j,d] of audited){
   const bef=get(old,i,j),aft=get(server,i,j),front=get(client,i,j);
   assert.equal(bef.network.closed,d,'exact formal server baseline');
   assert.equal(aft.network,undefined);assert.equal(front.network,undefined);
   const project=t=>({key:t.key,fourLane:t.fourLane,busCourt:t.busCourt,lots:t.lots.map(l=>[l.plotId,l.u,l.v,l.w,l.footprint,l.facing,l.use,l.name]),stops:t.stops});
   assert.deepEqual(project(bef),project(aft));assert.deepEqual(project(aft),project(front));
   // Directly compare authoritative server/onRoad and shipped client at
   // both legal lane centres across previously closed half-seams.
   for(const direction of [-1,1]){
    const seam=front.y+(d>0?560+front.dy:0),cy=front.y+front.dy+280;
    for(let y=cy;d*(y-seam)<=100;y+=2*d){
     const t=client.at(front.x+420,y),x=t.x+(t.avenue?420:roadCenter(t,y-t.y))-direction*localLane/2;
     assert.ok(onRoad(t,x,y));assert.ok(b.auditRoad(server.at(x,y),x,y));checked++;
    }
   }
  }
  for(const [i,j,d] of audited){
   // Existing explicit paired construction works overrides the planning fix.
   const row=d===1?j:j-1,key=blockKey(i,row),rec={test:{i,j:row,key,slot:4,kind:'walk',phase:'done'}};
   server.syncWorks(rec);client.syncWorks(rec);
   for(const [r,sign] of [[row,1],[row+1,-1]]){
    assert.equal(get(server,i,r).network?.closed,sign);assert.equal(get(client,i,r).network?.closed,sign);explicitWorks++;
   }
   server.syncWorks({});client.syncWorks({});
   assert.equal(get(server,i,j).network,undefined);assert.equal(get(client,i,j).network,undefined);
  }
 }
 let http=0;
 for(const n of Object.keys(manifest.changed)){
  const r=await app.fetch(new Request(base+(n==='/open-world.html'?'/open-world':'/world63-assets'+n),{headers}),env);
  assert.equal(r.status,200,n);const body=await r.text();if(n==='/open-world.html')assert.match(body,/xl32junction514-/);else assert.equal(sha(body),manifest.changed[n]);http++;
 }
 assert.equal(env.db.prepare('SELECT COUNT(*) n FROM society_receipts').get().n,0);
 console.log(JSON.stringify({serverClientLaneCentres:checked,explicitWorkOverrides:explicitWorks,http,productionWrites:0,browserExecuted:false}));
}finally{env.db.close();rmSync(dir,{recursive:true,force:true})}
