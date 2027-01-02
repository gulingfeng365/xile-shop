import{readFileSync}from'node:fs';import{gunzipSync}from'node:zlib';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{stageR1263OrdinaryVisualPublicBrakePlan}from'./compose-r1263-ordinary-visual-public-brake-full.mjs';
import{prepareR1263MallCommonEntry,combineR1263MallClockEntry}from'./compose-r1263-mall-common-model.mjs';
import{stageR1263RetailModelClockFloorEntry}from'./compose-r1263-retail-model-clock-floor.mjs';
import{visitorEdits}from'./compose-r1260-retail-model-visual-clock-floor.mjs';
import{combineOrdinaryIndoorEntries,expectedR1263OrdinaryIndoor}from'./compose-r1263-ordinary-indoor-full.mjs';
const [planPath,entryPath,workerPath,workforcePath,statsPath]=process.argv.slice(2),read=x=>readFileSync(x,'utf8'),H=x=>createHash('sha256').update(x).digest('hex'),entry=read(entryPath),worker=read(workerPath),planRaw=read(planPath),main='world63-map296-entry.mjs';
const originals=new Map([[main,entry],['worker.js',worker],['pop-formal-workforce-capacity-runtime.mjs',read(workforcePath)],['world63-statistics-runtime.mjs',read(statsPath)]]);
const ordinary=await stageR1263OrdinaryVisualPublicBrakePlan({originalModules:originals,planRaw}),mall=await prepareR1263MallCommonEntry(entry,worker),clock=await stageR1263RetailModelClockFloorEntry(entry),indoor=await combineR1263MallClockEntry(entry,mall.entry,clock.entry,visitorEdits),q=await combineOrdinaryIndoorEntries(entry,ordinary.get(main),indoor.entry),p=expectedR1263OrdinaryIndoor;
assert.equal(H(q.entry),p.candidate.changed.find(x=>x.name===main).sha);assert.deepEqual(q.leaves,p.leaves);assert.deepEqual(q.edges,p.edges);assert.ok(q.bothOrdersSame&&q.exactPackedInverse);
function asset(owner,n){const k=JSON.stringify('/'+n)+':"',i=owner.indexOf(k)+k.length;return gunzipSync(Buffer.from(owner.slice(i,owner.indexOf('"',i)),'base64')).toString()}
const candidates=new Map(ordinary);candidates.set(main,q.entry);for(const [n,s]of candidates)assert.equal(H(s),p.candidate.changed.find(x=>x.name===n).sha);
const syntax=[...candidates.values(),...q.leaves.map(x=>asset(q.entry,x.name)),asset(candidates.get('worker.js'),'city2d-world-calendar.js')];
for(const s of syntax){const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(r.status,0,r.stderr)}
await assert.rejects(()=>combineOrdinaryIndoorEntries(entry,ordinary.get(main)+' ',indoor.entry),/exact parent only declared original packed slots/);await assert.rejects(()=>combineOrdinaryIndoorEntries(entry,ordinary.get(main),indoor.entry+' '),/exact parent only declared original packed slots/);
console.log(JSON.stringify({actualEntry:H(q.entry),exactFourChangedOwners:true,fullSyntax:syntax.length,sharedCacheEdges:q.edges.length,modernPackedLeafCount:q.leaves.length,originalOrdinaryBusinessRetained:true,bothOrdersSame:true,exactInverse:true,tamperedParentsRejected:2,sourceOnly:true,officialAcceptance:false}));