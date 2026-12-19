import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';
import {gunzipSync} from 'node:zlib';

const fixture=globalThis.__r136TestBytes??null;
const read=(url)=>readFileSync(url,'utf8');
const sha=(text)=>createHash('sha256').update(text).digest('hex');
const manifest=fixture?.manifest??JSON.parse(read(new URL('./r136-hud-native-read-proof.json',import.meta.url)));
const worker=fixture?null:read(process.env.XILE_EXACT_R136_WORKER??(()=>{throw Error('Set XILE_EXACT_R136_WORKER to the verified, extracted R136 worker.mjs')})());
if(worker)assert.equal(sha(worker),manifest.productionRead.workerSha256);
const cut=(text,a,b)=>{const i=text.indexOf(a),j=text.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,'missing source '+a+' → '+b);return text.slice(i,j)};
const exact=(text,from,to)=>{assert.equal(text.split(from).length,2,'nonunique source: '+from.slice(0,65));return text.replace(from,to)};
const asset=path=>{
 if(fixture)return fixture.assets[path];
 const matches=Array.from(worker.matchAll(new RegExp('"'+path.replaceAll('.','\\.')+'"\\s*:\\s*"([A-Za-z0-9+/=]+)"','g')));
 assert.equal(matches.length,1,path);
 return gunzipSync(Buffer.from(matches[0][1],'base64')).toString('utf8');
};
const origMap=asset('/city2d.js'),societySource=asset('/city2d-society.js');
const sceneSource=asset('/city2d-scene-condition.js'),html=asset('/open-world.html'),visitorSource=asset('/city2d-visual-return.js');
assert.equal(sha(origMap),manifest.beforeSha256);
for(const [p,hash] of Object.entries(manifest.otherProofAssets))assert.equal(sha(asset(p)),hash,p);
const candidate=manifest.hunks.reduce((map,x)=>exact(map,x.before,x.after),origMap);
if(manifest.afterSha256)assert.equal(sha(candidate),manifest.afterSha256);
const reverse=[...manifest.hunks].reverse().reduce((map,x)=>exact(map,x.after,x.before),candidate);
assert.equal(reverse,origMap);
const source=(fixture?.baseline??process.env.XILE_HUD_BASELINE==='1')?origMap:candidate;

const pieces=fixture?.backend??{
 check:cut(worker,'h1=(e,t,n)=>Number.isSafeInteger',';function zc('),
 projection:cut(worker,'function zc(','function s4(')+cut(worker,'function Ul(','function y5('),
 storage:cut(worker,'async function n2(','function T4('),
 id:cut(worker,'p6=e=>Number.isSafeInteger',';async function g1(')+';'+cut(worker,'async function J1(','var ms=')
};
const productReaders=new Function('const '+pieces.check+';const '+pieces.id+';'+pieces.storage+pieces.projection+
 '\nreturn {readState:n2,playerView:Ul,scope:J1};')();
const moduleOf=x=>import('data:text/javascript;base64,'+Buffer.from(x).toString('base64'));
const {bindSceneCondition}=await moduleOf(sceneSource);
const {streetReentryStatus}=await moduleOf(visitorSource);
const actor='isolated-old-role',now=1700000000000;
const era=Object.freeze({request_id:'isolated-world-clock',world_ms:1699999999000});

async function readOld(record){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE society_world(version INTEGER, body TEXT); CREATE TABLE society_entities(revision INTEGER, body TEXT, kind TEXT, entity_id TEXT);');
 const raw=JSON.stringify({format:1,now,people:{[actor]:record}});
 db.prepare('INSERT INTO society_world VALUES(?,?)').run(7,raw);
 const reader={prepare(sql){assert.match(sql,/^SELECT /);return {all:()=>({results:db.prepare(sql).all()})}}};
 try{
  const state=await productReaders.readState(reader);
  assert.equal(state.version,7);
  const saved=state.state.people[actor],view=productReaders.playerView(saved,now);
  const scope=await productReaders.scope(undefined,actor,saved,era);
  assert.match(scope,/^[a-f0-9]{64}$/);
  assert.deepEqual(saved,record);
  assert.equal(db.prepare('SELECT body FROM society_world').get().body,raw);
  return {readOnly:true,preview:false,me:view,visualReturnScope:scope,worldVersion:7};
 }finally{db.close()}
}

const lifecycle=(world63OwnerPlay=true)=>{
 const proof= cut(societySource,'   if(world63OwnerPlay&&!command){\n    const cid=result?.me?.cid;','   if(world63OwnerPlay&&!command)\n    officialNutritionAllowed=');
 const scope= societySource.split('\n').find(l=>l.includes('officialFarm=result.officialFarm??null;visualReturnScope=result.visualReturnScope??null'));
 assert.ok(scope);
 const failure=cut(societySource,'    visualReturnScope=null;npcAgeOrigin=null;\n    if(world63OwnerPlay){','    body.querySelector(\'[data-court-review]\')');
 const check=cut(societySource,'pedestrianIntentIdentity:()=>','sessionRejected:()=>');
 return new Function('world63OwnerPlay',
 'let pedestrianReadIdentity=null,pedestrianReadStatus="pending",sessionRejected=false,data=null,visualReturnScope=null,npcAgeOrigin=null,officialFarm=null;\n'+
 'const register=(result,command)=>{if(!command&&result.me&&typeof result.visualReturnScope==="string")sessionRejected=false;\n'+proof+scope+'\ndata=result};\n'+
 'const fail=()=>{\n'+failure+'\n};\nreturn {register,fail,'+check+'sessionRejected:()=>sessionRejected,tradeSnapshot:()=>data,visualReturnScope:()=>visualReturnScope,visualReturnPending:()=>false,sceneClockReady:()=>true};')(world63OwnerPlay)
};
function renderEntry(society,{world63OwnerPlay=true}={}){
 const rows={};
 const panel={hidden:true,querySelectorAll(sel){assert.equal(sel,'meter[data-vital]');return Object.values(rows).map(x=>x.meter)},querySelector(){return injury}};
 const injury={hidden:true,textContent:''};
 for(const m of html.matchAll(/<meter data-vital="(health|shield|protection)" min="0" max="(\d+)"/g)){
  const [_,key,max]=m,counter={textContent:''},label={hidden:true,querySelector:()=>counter};
  rows[key]={counter,label,meter:{dataset:{vital:key},max:Number(max),value:0,parentElement:label}};
 }
 assert.equal(Object.keys(rows).length,3);
 const note={dataset:{},textContent:'',removeAttribute(){}};
 const body={hasAttribute:()=>false,setAttribute(){}};
 const document={hidden:false,body};
 const hud=bindSceneCondition(panel),visualReturn={locked:()=>state.locked},state={locked:false,painted:false,changed:false};
 assert.ok(source.includes('function frame(t){'));
 const start=cut(source,'function frame(t){',' const manual=streetMovementInput(');
 const step=source.split('\n').find(l=>l.includes('updateSceneCondition(society?.tradeSnapshot()?.me?.sceneCondition);'));
 assert.ok(step);
 const frame=new Function('env',
 'const {world63OwnerPlay,document,visualReturn,state,society,streetReentryStatus,updateSceneCondition,notes}=env;\n'+
 'const mapEntryStarted=0, world63Phone=null,officialHomeBuild=null,officialHomeRead=null,$=()=>notes,libraryReaderPage=null;\n'+
 'const canvas={parentElement:{setAttribute(){}},dataset:{}},benchPosture={stand(){}};\n'+
 'const clearInput=()=>{},resumeStreetView=()=>!state.changed,queueMainFrame=()=>{};\n'+
 'let path=[],nav="",last;const mapEntry=()=>state.painted;\n'+
 start.replace('painted:mapEntryPainted','painted:mapEntry()')+'\n'+step+'\n}\nreturn frame;'
 )({world63OwnerPlay,document,visualReturn,state,society,streetReentryStatus,updateSceneCondition:hud,notes:note});
 return {frame:()=>frame(100),state,document,panel,read:()=>Object.fromEntries(Object.entries(rows).filter(([,r])=>!r.label.hidden).map(([k,r])=>[k,r.counter.textContent]))};
}
const native='isolated-native-child';
const base={bag:{},fitness:30,generation:1};
const none={};
test('formal old cold reopen: actual format-1 row has a world scope but no native CID; the calculated full bars never appear',async()=>{
 const packet=await readOld(base);
 assert.deepEqual(packet.me.sceneCondition.health,{value:100,max:100});
 assert.deepEqual(packet.me.sceneCondition.shield,{value:26,max:26});
 assert.equal(packet.me.cid,undefined);
 const life=lifecycle(),page=renderEntry(life);life.register(packet);
 assert.equal(life.pedestrianIntentIdentity(),null);
 page.frame();
 assert.equal(page.panel.hidden,true);assert.deepEqual(page.read(),none);
});
test('reverse missing proof: valid native CID alone cannot render numbers on a painted page without the current world scope',async()=>{
 const packet=await readOld({...base,cid:native,health:0,vitals:{natural:0}});
 const life=lifecycle(),page=renderEntry(life);page.state.painted=true;
 life.register({...packet,visualReturnScope:null});
 assert.equal(life.pedestrianIntentIdentity(),null);
 page.frame();assert.equal(page.panel.hidden,true);assert.deepEqual(page.read(),none);
});
test('both strengths re-open the actual existing zero bars instead of refilling them; an invalid partial read remains unknown',async()=>{
 const life=lifecycle(),page=renderEntry(life);
 const packet=await readOld({...base,cid:native,health:0,vitals:{natural:0,protection:{key:'fictional-coat',max:24,durability:0}}});
 life.register(packet);page.frame();assert.equal(page.panel.hidden,false);
 assert.deepEqual(page.read(),{health:'0/100',shield:'0/50',protection:'0/24'});
 const partial=await readOld({...base,cid:native,health:null,vitals:{natural:6}});
 life.register(partial);page.frame();assert.deepEqual(page.read(),{shield:'6/26'});
});
test('a formal GET failure revokes both accepted bits; the previous snapshot is still in memory but does not render',async()=>{
 const packet=await readOld({...base,cid:native,health:42,vitals:{natural:7}});
 const life=lifecycle(),page=renderEntry(life);page.state.painted=true;
 life.register(packet);page.frame();assert.deepEqual(page.read(),{health:'42/100',shield:'7/26'});
 life.fail();assert.strictEqual(life.tradeSnapshot(),packet);
 page.frame();assert.deepEqual(page.read(),none);assert.equal(page.panel.hidden,true);
 life.register(packet);page.frame();assert.deepEqual(page.read(),{health:'42/100',shield:'7/26'});
});
test('different CID in an action reply cannot reuse the previous ordinary-GET proof; a same-CID pre-existing reply updates normally',async()=>{
 const p=await readOld({...base,cid:native,health:42,vitals:{natural:7}});
 const same=await readOld({...base,cid:native,health:43,vitals:{natural:8}});
 const other=await readOld({...base,cid:'isolated-native-other',health:99,vitals:{natural:12}});
 const life=lifecycle(),page=renderEntry(life);page.state.painted=true;life.register(p);page.frame();
 const actionView=({me})=>({me}); // no role-scope data on this illustrative existing POST packet
 life.register(actionView(same),{type:'pulse'});page.frame();
 assert.deepEqual(page.read(),{health:'43/100',shield:'8/26'});
 life.register(actionView(other),{type:'pulse'});page.frame();
 assert.deepEqual(page.read(),none);assert.equal(page.panel.hidden,true);
});
test('actual identity-lock early return clears displayed foreground values; unrelated preview remains unchanged',async()=>{
 const p=await readOld({...base,cid:native,health:42,vitals:{natural:7}});
 const life=lifecycle(),page=renderEntry(life);life.register(p);page.frame();
 assert.deepEqual(page.read(),{health:'42/100',shield:'7/26'});
 page.state.locked=true;page.frame();assert.equal(page.panel.hidden,true);
 const preview=lifecycle(false),old=renderEntry(preview,{world63OwnerPlay:false});old.state.painted=true;
 preview.register(await readOld(base));old.frame();
 assert.deepEqual(old.read(),{health:'100/100',shield:'26/26'});
});
test('exact whole production and candidate modules parse, only two anchored edits, exact rollback',()=>{
 new SourceTextModule(origMap);new SourceTextModule(candidate);new SourceTextModule(societySource);
 assert.equal(manifest.hunks.length,2);assert.equal(sha(reverse),manifest.beforeSha256);
});
