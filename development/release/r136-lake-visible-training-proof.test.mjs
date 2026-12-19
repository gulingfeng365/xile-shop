import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';

const fixture=globalThis.__lakeProofFixture??null;
const sha=s=>createHash('sha256').update(s).digest('hex');
const read=url=>readFileSync(url,'utf8');
const manifest=fixture?.manifest??JSON.parse(read(new URL('./r136-lake-visible-training-proof.json',import.meta.url)));
const worker=fixture?null:read(process.env.XILE_EXACT_R136_WORKER??(()=>{throw Error('Point XILE_EXACT_R136_WORKER to the checked R136 worker.mjs')})());
if(worker)assert.equal(sha(worker),manifest.workerSha256);
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a+' → '+b);return s.slice(i,j)};
const patch=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,60));return s.replace(a,b)};
const asset=p=>{
 if(fixture)return fixture.assets[p];
 const rows=Array.from(worker.matchAll(new RegExp('"'+p.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g')));
 assert.equal(rows.length,1,p);return gunzipSync(Buffer.from(rows[0][1],'base64')).toString('utf8');
};
const assets=Object.fromEntries(Object.keys(manifest.verifiedAssets).map(p=>[p,asset(p)]));
for(const [p,h] of Object.entries(manifest.verifiedAssets)){
 // Two larger assets may be supplied as separately extracted exact snippets
 // in the streamed fixture. The standalone on-disk run checks whole bytes.
 if(fixture&&!assets[p])continue;
 assert.equal(sha(assets[p]),h,p);
}
const original=assets['/city2d.js'],social=assets['/city2d-society.js'];
const mapNext=manifest.hunks.reduce((s,h)=>patch(s,h.before,h.after),original);
const inverse=[...manifest.hunks].reverse().reduce((s,h)=>patch(s,h.after,h.before),mapNext);
assert.equal(inverse,original);
if(manifest.candidateSha256)assert.equal(sha(mapNext),manifest.candidateSha256);
const map=(fixture?.baseline??process.env.XILE_LAKE_BASELINE==='1')?original:mapNext;

const geography=assets['/city2d-geometry.js'],region=assets['/city2d-region.js'],grid=assets['/city2d-grid.js'];
const coreSeat=fixture?.seat??JSON.parse(assets['/city2d-nation-data.js'].match(/export const seats=\[(\{[^\n]*?\})(?=,\{)/)[1]);
const dynamicImport=x=>import('data:text/javascript;base64,'+Buffer.from(x).toString('base64'));
const geo=await dynamicImport(cut(geography,'export const parkLakeSurface=', '// A deliberately local shore assist:'));
const nationalGrid=await dynamicImport('const seats='+JSON.stringify([coreSeat])+';const document={documentElement:{dataset:{nation:"63"}}};\n'+cut(grid,'export const national=','export function blockCoords('));
const {coreI:nI,coreJ:nJ,metre,localLane,streetTop,streetInset,national,blockKey}=nationalGrid;
const {parkLakeSurface,lakeFooting,lakePace}=geo;
const roads=fixture?.road??cut(assets['/city2d-streets.js'],'export function roadCenter(','\n// Bay coordinates drive striping');
const roadCenter=new Function(roads.replace(/^export /,'')+'\nreturn roadCenter;')();
const makeBlock=new Function('params',
 'const {coreI,coreJ,metre,localLane,streetTop,streetInset,national,parkLakeSurface,roadCenter}=params;\n'+
 'const width=840,originY=streetTop;\n'+
 cut(region,'const catalog={','export const services=')+
 cut(region,'const plans={','// Render geometry, doors and collision shapes').replace('export function parcelSize','function parcelSize')+
 region.slice(region.indexOf('export function makeBlock(')).replace('export function makeBlock','function makeBlock')+
 '\nreturn makeBlock;')({coreI:nI,coreJ:nJ,metre,localLane,streetTop,streetInset,national,parkLakeSurface,roadCenter});
const [u,v,rx]=parkLakeSurface,fixtures=Array.from({length:4},(_,id)=>({id,plot:{plotId:'synthetic-unbuilt-'+id,terrain:'land'}}));
const lake=makeBlock(nI+1,nJ+1,blockKey(nI+1,nJ+1),fixtures,new Map());
const pond=makeBlock(nI+2,nJ+1,blockKey(nI+2,nJ+1),fixtures,new Map(),{city:0,bend:0,pond:true});
const point=(tile,u,v)=>[tile.x+u,tile.y+v];
const deep=point(lake,u,v),shore=point(lake,u+rx-2,v),dry=point(lake,u+rx+16,v),decorative=point(pond,...pond.water.slice(0,2));

const snippets=fixture?.backend??{
 check:cut(worker,'h1=(e,t,n)=>Number.isSafeInteger',';function zc('),
 projection:cut(worker,'function zc(','function s4(')+cut(worker,'function Ul(','function y5('),
 id:cut(worker,'p6=e=>Number.isSafeInteger',';async function g1(')+';'+cut(worker,'async function J1(','var ms=')
};
const {view,readScope}=new Function('const '+snippets.check+';const '+snippets.id+';'+snippets.projection+'\nreturn {view:Ul,readScope:J1};')();
const now=1700000000000,uid='synthetic-fixture-account',cid='synthetic-fixture-native-cid',verifiedGen=3;
const valid={cid,generation:verifiedGen,swimming:{actorCid:cid,generation:verifiedGen,trained:true,certifiedAt:now-500}};
async function result(record){
 const scope=await readScope(undefined,uid,record,{request_id:'lake-proof-world-fixture',world_ms:now-1000});
 return {readOnly:true,preview:false,visualReturnScope:scope,paused:false,me:view(record,now)}
}
function reader(world63OwnerPlay){
 const proof=cut(social,'   if(world63OwnerPlay&&!command){\n    const cid=result?.me?.cid;','   if(world63OwnerPlay&&!command)\n    officialNutritionAllowed=');
 const cutRead=cut(social,'    visualReturnScope=null;npcAgeOrigin=null;\n    if(world63OwnerPlay){','    body.querySelector(\'[data-court-review]\')');
 const access=cut(social,'pedestrianIntentIdentity:()=>','sessionRejected:()=>');
 const line=social.split('\n').find(x=>x.includes('officialFarm=result.officialFarm??null;visualReturnScope=result.visualReturnScope??null'));
 assert.ok(line);
 return new Function('world63OwnerPlay',
 'let pedestrianReadIdentity=null,pedestrianReadStatus="pending",sessionRejected=false,data=null,visualReturnScope=null,officialFarm=null,npcAgeOrigin=null;\n'+
 'const apply=(result,command)=>{\n'+proof+line+'\ndata=result;};\n'+
 'const fail=()=>{\n'+cutRead+
 '\n};return {apply,fail,'+access+'tradeSnapshot:()=>data,roadClockPaused:()=>false};')(world63OwnerPlay)
}
function openEntry(world63OwnerPlay=true){
 const society=reader(world63OwnerPlay),trace=[],notes=[];
 const panel={hidden:true},msg={get textContent(){return trace.at(-1)},set textContent(v){trace.push(v)}};
 const toast={textContent:''},control={textContent:'辅助回岸',disabled:false,addEventListener(){}};
 const document={hidden:false},canvas={dataset:{}};
 const named={world63Lake:panel,world63LakeStatus:msg,world63LakeAssist:control,status:toast};
 const draw=new Function('env',
 'const {society,world63OwnerPlay,lakeFooting,lakePace,lake,pond,document,canvas,named,notes}=env;\n'+
 'const world63ScopedPlay=true,world={at:(x,y)=>x<pond.x?lake:pond};let x=0,y=0;\n'+
 'const indoor=()=>false,inDetention=()=>false,paused=()=>false,car=null,cycleRide=null,cab=null,passage=null,bridgeRide=null,trainRide=null,silverRide=null,coastRide=null;\n'+
 'const $=id=>named[id],tell=s=>{notes.push(s);named.status.textContent=s};\n'+
 'const lakeReturnPoint=()=>{throw Error("This display test must never start a route")};\n'+
 cut(map,'function manualLakeFooting(){','function steer(')+
 '\nconst place=(pt)=>{[x,y]=pt};\nconst enter=(pt)=>{const waterBefore=manualLakeFooting();place(pt);\n'+
 cut(map,'  const waterHere=manualLakeFooting();','  canvas.dataset.x=Math.round(x);canvas.dataset.y=Math.round(y)')+
 '\nshowLakeStatus(manualLakeFooting())};\nreturn {place,enter,loop:()=>showLakeStatus(manualLakeFooting()),pace:()=>lakePace(manualLakeFooting(),swimTraining())};'
 )({society,world63OwnerPlay,lakeFooting,lakePace,lake,pond,document,canvas,named,notes});
 // Set starting feet to the actual dry edge; no physical movement is dispatched.
 draw.place(dry);
 return {...draw,society,panel,trace,msg,control,toast,notes,document};
}
const certified='湖中深水 · 已具备游泳能力',unknown='湖中深水 · 未确认游泳能力，建议回岸',swimming='湖中深水 · 正在游泳。';
test('exact national map and original classifier name and identify the one park lake, not an ordinary drawn pond',()=>{
 assert.ok(national);assert.match(assets['/city2d-roam.js'],/\['湖畔公园',1,1,'lake','湖心桥'\]/);
 assert.equal(lake.lake,true);assert.deepEqual(lake.water,parkLakeSurface);
 assert.equal(lakeFooting(lake,...deep)?.kind,'deep');assert.equal(lakeFooting(lake,...shore)?.kind,'shore');
 assert.equal(lakeFooting(lake,...dry),null);
 assert.equal(pond.lake,false);assert.ok(pond.water);assert.equal(lakeFooting(pond,...decorative),null);
});
test('the real projection distinguishes same CID/generation/timestamp from unknown, not a game permission gain',async()=>{
 const p=openEntry();const confirmed=await result(valid);
 p.society.apply(confirmed);p.enter(deep);assert.equal(p.msg.textContent,certified);assert.equal(p.toast.textContent,swimming);
 for(const record of [
  {cid,generation:verifiedGen},
  {...valid,swimming:{...valid.swimming,actorCid:'different-fixture-cid'}},
  {...valid,generation:verifiedGen+1},
  {...valid,swimming:{...valid.swimming,certifiedAt:now+1}}
 ]){
  const m=await result(record);assert.equal(m.me.sceneCondition.swimTrained,false);
  p.society.apply(m);p.loop();assert.equal(p.msg.textContent,unknown);assert.equal(p.control.disabled,false);
 }
});
test('failed ordinary GET leaves a previous true projection in memory but its park-lake confirmation and original stale toast both clear once',async()=>{
 const v=await result(valid),p=openEntry();
 p.society.apply(v);p.enter(deep);assert.equal(p.msg.textContent,certified);
 const unchangedGamePace=p.pace();p.society.fail();p.loop();p.loop();
 assert.strictEqual(p.society.tradeSnapshot(),v);assert.equal(p.society.tradeSnapshot().me.sceneCondition.swimTrained,true);
 assert.deepEqual(p.trace,[certified,unknown]);
 assert.deepEqual(p.notes,[swimming,'湖中深水 · 未确认游泳能力。']);
 assert.equal(p.pace(),unchangedGamePace);assert.equal(p.control.textContent,'辅助回岸');assert.equal(p.control.disabled,false);
});
test('a previous true snapshot without two current role proofs cannot announce that role as swimming on the first deep frame',async()=>{
 const p=openEntry();const v=await result(valid);
 p.society.apply({...v,visualReturnScope:null});
 assert.equal(p.society.pedestrianIntentIdentity(),null);
 p.enter(deep);
 assert.equal(p.msg.textContent,unknown);assert.equal(p.notes.length,1);assert.doesNotMatch(p.toast.textContent,/正在游泳/);
});
test('do not overwrite a different notice, and the next real same-person read restores normal confirmation without duplicate paint',async()=>{
 const p=openEntry(),v=await result(valid);p.society.apply(v);p.enter(deep);
 p.toast.textContent='另一个游戏提示';
 p.society.fail();p.loop();assert.equal(p.msg.textContent,unknown);
 assert.equal(p.toast.textContent,'另一个游戏提示');assert.deepEqual(p.notes,[swimming]);
 p.society.apply(v);p.loop();p.loop();assert.equal(p.msg.textContent,certified);
 assert.deepEqual(p.trace,[certified,unknown,certified]);
});
test('shallow, painted-only pond, dry and preview keep original UI; no change to controls',async()=>{
 const v=await result(valid);
 const p=openEntry();p.society.apply(v);p.enter(shore);
 assert.equal(p.msg.textContent,'湖边浅水');assert.equal(p.control.disabled,false);assert.equal(p.panel.hidden,false);
 p.enter(dry);assert.equal(p.panel.hidden,true);
 p.enter(decorative);assert.equal(p.panel.hidden,true);
 const preview=openEntry(false);preview.society.apply({...v,visualReturnScope:null});preview.enter(deep);
 assert.equal(preview.msg.textContent,certified);assert.equal(preview.toast.textContent,swimming);
});
test('only the three anchored static map display regions differ and the original bytes are restorable',()=>{
 assert.equal(manifest.hunks.length,3);assert.equal(inverse,original);
 const paceCall='  const waterPace=fast.manual*lakePace(waterBefore,swimTraining());';
 assert.ok(original.includes(paceCall)&&mapNext.includes(paceCall));
 new SourceTextModule(original);new SourceTextModule(mapNext);
});
