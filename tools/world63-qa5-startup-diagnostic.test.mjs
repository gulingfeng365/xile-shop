import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';
const root=process.env.QA5_DIAGNOSTIC_SOURCE_DIR??resolve('site');
const city=readFileSync(resolve(root,'city2d.js'),'utf8'),society=readFileSync(resolve(root,'city2d-society.js'),'utf8');
const host='https://qa5.xn--fjqs1p.shop',main='https://xn--fjqs1p.shop',other='https://qa1.xn--fjqs1p.shop';
function between(s,a,b){const start=s.indexOf(a);assert(start>=0,a);const end=s.indexOf(b,start);assert(end>start,b);return s.slice(start,end)}
const cityDefs=between(city,'// Temporary startup visibility for the specifically admitted QA5 page only.','async function loadRebuild(){');
const societyHelpers=between(society,'// Temporary QA5 startup diagnosis, based only on the existing natural',society.includes('// Current city shop offers')?'// Current city shop offers':'  if(!command)overviewGrace.clear();');
const scope='b'.repeat(64),sentinel='PRIVATE-ISOLATED-DEMO-NEVER-EXPOSE';
function doc(mode='approved',loading=true,hidden=false){return {hidden,body:{dataset:{},hasAttribute:k=>k==='data-world63-map-loading'&&loading},getElementById:()=>mode===null?null:{textContent:typeof mode==='object'?'{malformed':JSON.stringify({mode})}}}
function cityContext(origin=host,mode='approved'){
 const document=doc(mode);const context=vm.createContext({document,location:{origin},rebuildBinding:document.getElementById()});
 vm.runInContext(cityDefs,context);return context;
}
function societyContext(origin=host,mode='approved',owner=true,loading=true,hidden=false){
 const document=doc(mode,loading,hidden);const context=vm.createContext({document,location:{origin},world63OwnerPlay:owner});
 vm.runInContext(societyHelpers,context);return context;
}
function parse(doc,key){return JSON.parse(doc.body.dataset[key])}
const role={visualReturnScope:()=>scope,mapScopeReadState:()=> 'confirmed',sceneClockReady:()=>true,visualReturnPending:()=>false,tradeSnapshot:()=>({me:{id:sentinel}}),sessionRejected:()=>false};
test('QA5 approved page stage and visible frame facts are only booleans/enums; no actual scope/role/position',()=>{
 const c=cityContext();assert.equal(c.document.body.dataset.qa5StartupStage,'map-loading');
 c.role=role;vm.runInContext("qa5StartupPhase('map-prepared');qa5StartupFrame('waiting',false,false,false,role,false)",c);
 const x=parse(c.document,'qa5StartupFrame');assert.equal(x.scope,true);assert.equal(x.hasMe,true);assert.equal(x.clockReady,true);assert.equal(x.scopeRead,'confirmed');assert.equal(c.document.body.dataset.qa5StartupStage,'frame-waiting');
 assert(!JSON.stringify(c.document.body.dataset).includes(scope));assert(!JSON.stringify(c.document.body.dataset).includes(sentinel));
 vm.runInContext("qa5StartupFrame('ready',false,false,true,role,false)",c);assert.equal(c.document.body.dataset.qa5StartupStage,'frame-resume-wait');
 vm.runInContext("qa5StartupFrame('ready',false,false,false,role,false)",c);assert.equal(c.document.body.dataset.qa5StartupStage,'frame-ready');
 const old=JSON.stringify(c.document.body.dataset);vm.runInContext("qa5StartupFrame('waiting',true,true,false,role,false)",c);assert.equal(JSON.stringify(c.document.body.dataset),old);
});
test('main/other QA/old/malformed/missing map bindings never produce diagnostics',()=>{
 for(const [origin,mode]of [[main,'approved'],[other,'approved'],[host,'off'],[host,null],[host,{}]]){
  const c=cityContext(origin,mode);vm.runInContext("qa5StartupPhase('map-rejected');qa5StartupFrame('waiting',false,false,false,null,false)",c);assert.deepEqual(c.document.body.dataset,{});
  const s=societyContext(origin,mode);assert.equal(vm.runInContext('qa5OverviewEnabled(document,location.origin)',s),false);
 }
 for(const s of [societyContext(host,'approved',false),societyContext(host,'approved',true,false)])assert.equal(vm.runInContext('qa5OverviewEnabled(document,location.origin)',s),false);
});
const pending=between(society,'  const qa5Overview=!command&&qa5OverviewEnabled(document,location.origin)?','  let admissionReceived=');
const received=between(society,'    if(qa5Overview){qa5Overview.httpStatus=','\n    if(res.status===401||res.status===403)');
const decoded=between(society,'   if(qa5Overview){qa5Overview.decoded=true;','\n   if(!command){');
const final=between(society,'   if(qa5Overview){\n    qa5Overview.stage=responseDecoded?','\n   busy=false;');
function start(c){c.command=null;vm.runInContext(pending,c)}
function finish(c,{responseDecoded,overviewStatus,clockReady=false,effortClockAccepted=false,issuedInForeground=true,mapScopeReadState='initial'}){Object.assign(c,{responseDecoded,overviewStatus,sceneClock:{ready:()=>clockReady},effortClockAccepted,issuedInForeground,mapScopeReadState});vm.runInContext(final,c)}
test('natural original GET still has required map-mode header; pending state captures a genuinely unresolved request without retry',()=>{
 const line=society.split('\n').find(l=>l.includes('const res=await fetch(url,command?'));assert(line&&line.includes(":{headers:{'X-Xile-Map-Mode':'national-63'}})"));
 assert(!societyHelpers.includes('fetch('));assert(!cityDefs.includes('fetch('));
 const c=societyContext();assert.equal(vm.runInContext('qa5OverviewEnabled(document,location.origin)',c),true);
 start(c);assert.deepEqual(parse(c.document,'qa5StartupOverview'),{stage:'waiting',httpStatus:null,decoded:false,hidden:false});
 assert.equal(c.document.body.dataset.qa5StartupFirst,undefined);
});
test('ordinary decoded healthy overview records protocol, scope and admitted clock as booleans only',()=>{
 const c=societyContext();start(c);c.res={status:200};vm.runInContext(received,c);assert.equal(parse(c.document,'qa5StartupOverview').httpStatus,200);
 c.result={me:{uid:sentinel},trafficClock:{protocol:'world63-dual-phase-v1',raw:sentinel},calendar:{raw:sentinel},visualReturnScope:scope,error:sentinel,admission:sentinel};
 vm.runInContext(decoded,c);finish(c,{responseDecoded:true,overviewStatus:200,clockReady:true,effortClockAccepted:true,mapScopeReadState:'confirmed'});
 const x=parse(c.document,'qa5StartupOverview');for(const k of ['hasMe','hasClock','dualPhase','hasCalendar','hasScope','clockReady','clockAdmitted'])assert.equal(x[k],true,k);
 assert.equal(x.admission,'none');assert.equal(x.modeMismatch,false);assert(!JSON.stringify(c.document.body.dataset).includes(sentinel));assert(!JSON.stringify(c.document.body.dataset).includes(scope));
});
test('actual mode mismatch, undecodable response, hanging/no-response and background are distinct with first outcome retained',()=>{
 const c=societyContext();start(c);c.res={status:403};vm.runInContext(received,c);c.result={error:'地图运行模式不匹配。'};vm.runInContext(decoded,c);finish(c,{responseDecoded:true,overviewStatus:403,mapScopeReadState:'rejected'});
 const first=c.document.body.dataset.qa5StartupFirst;assert.equal(JSON.parse(first).modeMismatch,true);assert.equal(JSON.parse(first).httpStatus,403);assert.equal(JSON.parse(first).hasScope,false);
 // A new in-flight record cannot overwrite the first completed snapshot.
 vm.runInContext("qa5OverviewEmit(document,{stage:'waiting',httpStatus:null,decoded:false},false)",c);assert.equal(c.document.body.dataset.qa5StartupFirst,first);
 const b=societyContext(host,'approved',true,true,true);start(b);finish(b,{responseDecoded:false,overviewStatus:null,issuedInForeground:false,mapScopeReadState:'transient'});
 const x=parse(b.document,'qa5StartupOverview');assert.equal(x.stage,'no-response');assert.equal(x.hidden,true);assert.equal(x.foreground,false);assert.equal(x.clockReady,false);
 const bad=societyContext();start(bad);bad.res={status:200};vm.runInContext(received,bad);finish(bad,{responseDecoded:false,overviewStatus:200,mapScopeReadState:'transient'});assert.equal(parse(bad.document,'qa5StartupOverview').stage,'response-invalid');
});
test('other host, unavailable binding and non-overview operation keep diagnostics silent',()=>{
 for(const [origin,mode,command]of [[main,'approved',null],[other,'approved',null],[host,'off',null],[host,'approved',{type:'pulse'}]]){
  const c=societyContext(origin,mode);c.command=command;vm.runInContext(pending,c);assert.deepEqual(c.document.body.dataset,{});
 }
});
