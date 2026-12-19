// Preflight only. Run from repository root:
// node tools/qa/world63-shore-practice-get-boundary.mjs EXACT_R139_CITY2D_JS EXACT_R139_OPEN_WORLD_HTML
// Requires the three Git objects referenced below and locally decoded immutable assets.
// Reads no live game URL, credentials, browser, or database; DOM/media and auth dependencies are fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {pathToFileURL} from 'node:url';
const authPath='development/society/world63-auth-entry.mjs';
const git=(ref,path)=>execFileSync('git',['show',ref+':'+path],{encoding:'utf8'});
const hashOf=text=>createHash('sha256').update(text).digest('hex');
const block=(text,label)=>{
 const a=text.indexOf('function '+label+'('),b=text.indexOf('\n}',a);
 assert.ok(a>=0&&b>a,label);return text.slice(a,b+2);
};
function authFactory(input, bindings){
 const a=input.indexOf("const root='/world63-assets/';");assert.ok(a>=0);
 return runInNewContext(input.slice(a).replace(/\bexport (?=(?:async )?function|const)/g,'')+
  '\nworld63AuthEntry;', {...bindings,Response,URL});
}
export async function run({oldAuth,newAuth,assessment,status,seam,htmlLake}){
 assert.equal((htmlLake.match(/id="world63LakeAssist"/g)??[]).length,1);
 assert.doesNotMatch(htmlLake,/id="world63ShorePractice"/);
 const scope='c'.repeat(64),world={now:10,people:{}}, clock={worldMs:20,paused:false};
const national=true,world63LifePolicy={},owner='offline-member',epoch={request_id:'epoch-fixture',world_ms:0};
let sql=[],certCalls=0;
const hash=s=>s,readAuthority=async()=>({ok:true,clock,world:{version:1,processedMs:10},account:null}), readState=async()=>({state:world,version:1});
const validWorld63=()=>true,playerProfile=()=>null,view=(state,user)=>({me:structuredClone(state.people[user]),associations:{groups:[]}}),readWorld63Epoch=async()=>epoch,world63VisualReturnScope=async()=>scope,trafficClockProjection=() => null,readWorld63ContinuationStatus=async()=>null;
const hasWorld63SwimQualificationAdapter=()=>{certCalls++;return true},readWorld63SwimQualificationAdapter=()=>{throw Error('private read must remain off')};
const env={SOCIETY:'enabled',WORLD_CLOCK:{fetch(){}},XILE_DB:{prepare(query){sql.push(query);assert.match(query.trim(),/^SELECT /);return {bind(){return {first:async()=>({user_id:owner}),all:async()=>({results:[]})}}}}}};

 const deps={national,world63LifePolicy,hash,readAuthority,readState,validWorld63,playerProfile,view,readWorld63Epoch,world63VisualReturnScope,trafficClockProjection,readWorld63ContinuationStatus,hasWorld63SwimQualificationAdapter,readWorld63SwimQualificationAdapter};
 const old=authFactory(oldAuth,deps),next=authFactory(newAuth,deps);
 const originalAssist={textContent:'辅助回岸',disabled:false};
 const nodes={world63Lake:{hidden:true},world63LakeAssist:originalAssist,world63LakeStatus:{textContent:''}};
 let snapshot,foot,extraFoot=0,child=0,unexpectedProviderCalls=0;
 let model={width:390,height:844,immersive:false,injectNeverProvider:false};
 const mount=()=>{
  const society={tradeSnapshot:()=>snapshot,pedestrianIntentIdentity:()=>({cid:snapshot.me.cid,scope}),
   visualReturnScope:()=>scope,sessionRejected:()=>false};
  if(model.injectNeverProvider)society.shorePracticeOffer=()=>{unexpectedProviderCalls++;throw Error('spatial gate must win')};
  const worldFrame={hasAttribute(attr){assert.equal(attr,'data-map-presentation');return model.immersive},append(){child++}};
  const matchMedia=query=>{assert.equal(query,'(min-width:360px) and (min-height:560px)');return {matches:model.width>=360&&model.height>=560}};
  return runInNewContext('let shoreAssist=null;\n'+assessment+'\n'+status+'\n'+seam+
   '\n({showLakeStatus,syncShorePracticeOffer});',{
   $:k=>nodes[k],world63OwnerPlay:true,matchMedia,worldFrame,canvas:{},paused:()=>false,society,
   document:{hidden:false,createElement(){throw Error('unexpected practice button')}},
   manualLakeFooting:()=>{extraFoot++;return foot},canAssistShore:()=>true
  });
 };
 const path='/api/world/world63/society';
 const ui=mount();
 async function read(app,cookie=true) {
 sql=[];const resp=await app.fetch(new Request('https://isolated.invalid'+path+'?privateSwimQualificationEnabled=true',{headers:cookie?{cookie:'__Host-xile_session=offline-fixture'}:undefined}),env);
 const body=await resp.text();return {status:resp.status,body,head:[...resp.headers],sql:[...sql]};
}
const prior=old({},{api:path,ownerVisualReturn:true}), candidate=next({},{api:path,ownerVisualReturn:true,privateSwimQualification:{}});
for(const [label,cid] of [['legacy',null],['native','offline-cid']]){
 world.people[owner]={...(cid?{cid,generation:1}:{}),sceneCondition:{health:{value:100,max:100},shield:{value:30,max:30}}};
 const base=await read(prior), after=await read(candidate);
 assert.equal(after.status,200);assert.deepEqual(after,base);snapshot=JSON.parse(after.body);
 assert.equal(snapshot.me.sceneCondition.shield.value,30);assert.equal(snapshot.readOnly,true);
 foot={kind:'shore',lake:'offline-lake'};ui.showLakeStatus(foot);ui.syncShorePracticeOffer();
 assert.equal(nodes.world63LakeStatus.textContent,'湖边浅水');assert.equal(nodes.world63LakeAssist.textContent,'辅助回岸');
 console.log(label+': GET byte-identical status/body/headers/SELECTs; R139 health/shield 100/30; shallow return button unchanged');
}
const denied=await read(candidate,false);assert.equal(denied.status,401);assert.equal(denied.sql.length,0);assert.equal(Object.hasOwn(JSON.parse(denied.body),'me'),false);
snapshot.me.sceneCondition.swimTrained=true; // authority-shaped UI negative, not a course or GET assertion
foot={kind:'deep',lake:'offline-lake'};ui.showLakeStatus(foot);ui.syncShorePracticeOffer();
assert.equal(nodes.world63LakeStatus.textContent,'湖中深水 · 已核验游泳资格');assert.equal(nodes.world63LakeAssist.textContent,'辅助回岸');

assert.deepEqual([certCalls,child,extraFoot],[0,0,0]);
for(const [width,height,immersive,strictSpace] of [[320,568,false,true],[520,200,true,true],[390,844,true,true],[390,844,false,false]]){
 model={width,height,immersive,injectNeverProvider:strictSpace};
 const u=mount();
 for(const kind of ['shore','deep',null,'shore']){
  foot=kind?{kind,lake:'offline-lake'}:null;
  u.showLakeStatus(foot);u.syncShorePracticeOffer();
  assert.equal(nodes.world63Lake.hidden,!kind);
  assert.equal(nodes.world63LakeAssist,originalAssist);
  if(kind){assert.equal(originalAssist.textContent,'辅助回岸');assert.equal(originalAssist.disabled,false)}
 }
}
assert.deepEqual([certCalls,child,extraFoot,unexpectedProviderCalls],[0,0,0,0]);
console.log('401 hides actor; verified swimming still has no practice; 320×568, 520×200, 390×844 immersive fall back to unchanged original return control; 390×844 ordinary, missing provider, stays closed (DOM/media model only)');

}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [mapPath,htmlPath]=process.argv.slice(2);
 assert.ok(mapPath&&htmlPath,'Usage: node tools/qa/world63-shore-practice-get-boundary.mjs EXACT_R139_CITY2D_JS EXACT_R139_OPEN_WORLD_HTML');
 const map=readFileSync(mapPath,'utf8'),htmlLake=readFileSync(htmlPath,'utf8');
 assert.equal(hashOf(map),'dcffb09ed491641336a04122df3e27025c32ad75715a3460c86c305a950828e8');
 assert.equal(hashOf(htmlLake),'0a9e43f78ffd2517230cd1bb251a142283a64e1f47b1e42f186c593dda75f408');
 const recipe=JSON.parse(git('fdaefaccac5cb10c9b58ce9d3d8f00be8041bf28','development/release/preflight-r139-optional-shore-practice-seam.json'));
 const [anchor,insert]=recipe.hunks[0];assert.ok(insert.endsWith(anchor));
 await run({
  oldAuth:git('afc5a7d085476981b0533808cbe2d21cdc81a632',authPath),
  newAuth:git('7ff1b5db92e05c52d6e3aa5671b2fa35f2d86b49',authPath),
  assessment:block(map,'lakeSwimAssessment'),status:block(map,'showLakeStatus'),seam:insert.slice(0,-anchor.length),htmlLake
 });
}
