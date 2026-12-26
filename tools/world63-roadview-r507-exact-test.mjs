// Exact packaged asset and real canvas-boundary regression of the isolated
// road-view change. No website writes and no Chromium/browser claim.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync,copyFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gunzipSync} from 'node:zlib'
import {spawnSync} from 'node:child_process'
import {fixture,localApp} from './xl32-g11-growth-replay.mjs'
const [file,hash,base,baseHash]=process.argv.slice(2)
const sha=x=>createHash('sha256').update(x).digest('hex')
const worker=readFileSync(file,'utf8'),prior=readFileSync(base,'utf8')
assert.equal(sha(worker),hash);assert.equal(sha(prior),baseHash)
const re=/"(\/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g
const packed=s=>new Map([...s.matchAll(re)].map(([,n,v])=>[n,v]))
const before=packed(prior),after=packed(worker)
assert.deepEqual([...before.keys()].sort(),[...after.keys()].sort())
const changed=[...after.keys()].filter(n=>after.get(n)!==before.get(n)).sort()
assert.deepEqual(changed,['/city2d-road-view.js','/city2d.js','/open-world.html'])
assert.equal(worker.replace(re,'"$1"'),prior.replace(re,'"$1"'))
const decode=(map,n)=>gunzipSync(Buffer.from(map.get(n),'base64')).toString('utf8')
const norm=s=>s.replace(/(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+/g,'$1')
for(const n of ['/city2d.js','/open-world.html'])assert.equal(norm(decode(before,n)),norm(decode(after,n)))
const app=await localApp(file,hash),f=await fixture(app,'base',100)
const temp=mkdtempSync(join(tmpdir(),'xile-roadview-exact-'))
try{
 const h={'X-Xile-Map-Mode':'national-63',cookie:'__Host-xile_session='+f.actor.token}
 const index=await app.fetch(new Request('https://growth-proof.invalid/open-world',{headers:h}),f.env)
 assert.equal(index.status,200);assert.ok((await index.text()).includes('-xl32roadview514-'))
 for(const n of ['/city2d-road-view.js','/city2d.js']){
  const r=await app.fetch(new Request('https://growth-proof.invalid/world63-assets'+n,{headers:h}),f.env)
  assert.equal(r.status,200);assert.equal(sha(await r.text()),sha(decode(after,n)))
 }
 assert.equal(f.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.actor.id).deposit,100)
 for(const [name,map]of [['before',before],['after',after]]){
  const dir=join(temp,name);mkdirSync(join(dir,'site'),{recursive:true});mkdirSync(join(dir,'tools'))
  writeFileSync(join(dir,'package.json'),'{"type":"module"}')
  for(const n of map.keys())if(n.endsWith('.js')||n.endsWith('.mjs'))writeFileSync(join(dir,'site',n.slice(1)),decode(map,n))
 }
 const old=(await import(pathToFileURL(join(temp,'before/site/city2d-road-view.js')).href)).streetReplay
 const next=(await import(pathToFileURL(join(temp,'after/site/city2d-road-view.js')).href)).streetReplay
 let frameCount=0
 for(const scenario of [[0,17],[54,3],[6,12],[0,0]]){
  // Compare exact same solver outputs, not merely matching summaries.
  const a=old(...scenario,{mixed:true,seconds:5,fps:25}),b=next(...scenario,{mixed:true,seconds:5,fps:25})
  try{
   for(let i=0;i<126;i++){
    const x=a.next(),y=b.next();assert.equal(x.done,y.done)
    if(x.done)break
    const {tiles,...rest}=y.value;assert.equal(tiles.length,9)
    assert.deepEqual({person:x.value.person,cars:x.value.cars,time:x.value.time,lights:x.value.lights,elapsed:x.value.elapsed,occupied:x.value.occupied,stats:x.value.stats},
     {person:rest.person,cars:rest.cars,time:rest.time,lights:rest.lights,elapsed:rest.elapsed,occupied:rest.occupied,stats:rest.stats})
    frameCount++
   }
  }finally{a.return();b.return()}
 }
 assert.equal(frameCount,504)
 const tools=['world63-roadview514-canvas.test.mjs','world63-roadview514-ambient.test.mjs']
 for(const n of tools)copyFileSync(new URL('./'+n,import.meta.url),join(temp,'after/tools',n))
 const tests=spawnSync(process.execPath,['--test','--test-concurrency=1',...tools.map(n=>'tools/'+n)],{cwd:join(temp,'after'),env:{...process.env,CITY_NATIONAL:'1'},encoding:'utf8'})
 console.log(tests.stdout);assert.equal(tests.status,0,tests.stderr)
 console.log(JSON.stringify({realWorkerAssetGet:3,simulationComparedFrames:frameCount,geometryChanged:false,serverUnchanged:true,changed,unchanged:before.size-changed.length,canvasBoundaryTests:8,browserExecuted:false}))
}finally{f.db.close();rmSync(temp,{recursive:true,force:true})}
