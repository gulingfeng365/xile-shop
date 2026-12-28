// Native browser/HTTP P0 test, exact packed R833 source slices.
// Run: node tools/test-world63-g10-police-report-feedback.mjs <local R833 public fixture json>
// The fixture is extracted from authorized deployed public JS and the
// original named report owner function; no real records, credentials,
// production writes, or actual formal host accesses occur.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import {patchPoliceSource,undoPoliceSource,R833} from './world63-g10-police-report-feedback.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const fixture=JSON.parse(readFileSync(process.argv[2],'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
function packed(k){const original=gunzipSync(Buffer.from(fixture[k],'base64')).toString();assert.equal(sha(original),R833[k]);const patched=patchPoliceSource(k,original);assert.equal(undoPoliceSource(k,patched),original);return patched}
const everyday=packed('everyday'),pocket=packed('pocket');
const ev=everyday.slice(everyday.indexOf('const groups='),everyday.indexOf('export function parcel'));
const ph=pocket.slice(pocket.indexOf('export const mapPoliceReasons='),pocket.indexOf('// Only disclosure and UI focus.'));
assert.ok(ev.includes('export function everyday')&&ph.includes('createMapPoliceSubmission'));
const {recordPoliceCall,caseDesk}=new Function(`
const reviewLease=180000,deskCity=spot=>spot?.room==='street'?0:null,reviewOfficer=()=>null,dispatchActive=()=>false,fieldFor=()=>null;
const walkingPresenceSince=()=>1,codeView=()=>({revision:1,statutes:[]}),invitations=()=>[],publicCases=()=>[];
${fixture.identity}
${fixture.review}
${fixture.server}
return {recordPoliceCall,caseDesk};`)();
const originalRole={cid:'fixture-cid',generation:2},state={now:1000000,people:{'fixture-player':originalRole},policeDeskSeq:0};
const presence={room:'street',x:1234,y:5678,alias:'fixture-alias-private'};
const db={prepare(){return{bind(id){return{async first(){return id==='fixture-player'?presence:null}}}}}};
let requests=0,writes=0,delayed=0,mode='normal',lastPayload;
const holds=new Map();
function releaseHeld(n){const go=holds.get(n);assert.ok(go,'expected held response '+n);holds.delete(n);go()}
const testHTML=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>dialog{max-width:calc(100vw - 28px);max-height:calc(100vh - 28px);overflow:auto}button{margin:4px;padding:8px}#rides{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}#world63PoliceStatus{min-height:2em}</style><button id=everyday>动作</button><button id=streetPhone>备用手机</button><a id=world63PhoneLink href="/phone">手机</a><output id=status></output><dialog id=placeNote><button id=cancelAction>关闭动作</button><h2 id=title></h2><p id=body></p><a id=visit></a><div id=rides></div></dialog><dialog id=streetPhoneDialog><button id=closePhone>关闭手机</button><iframe id=streetPhoneFrame></iframe></dialog><script type=module src=/fixture-ui.mjs></script>`;
const browserCode=`
const cityNames=['fixture-city'],emotes=Object.fromEntries(['wave','cheer','help','thanks','sorry','quiet','dance','stretch','point','phone','look','rude'].map(k=>[k,[k,k,k]]));
${ev}
${ph}
const $=id=>document.getElementById(id),tell=s=>$('status').textContent=s,stop=()=>{},clearInput=()=>{};
const world63OwnerPlay=true,world63ReadOnly=false,world63ScopedPlay=false;
const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b};
let role='fixture-role-A',delayPosition=0,netFailure=false;
window.setRole=v=>{role=v};window.setPositionDelay=v=>{delayPosition=v};window.setNetFailure=v=>{netFailure=v};
const refreshPosition=async()=>{await new Promise(r=>setTimeout(r,delayPosition));return true};
const submit=async command=>{if(netFailure)throw Error('fixture-network');const r=await fetch('/api/world/world63/society',{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({...command,request:crypto.randomUUID()})});return r.json()};
const gate=createMapPoliceSubmission({scope:()=>role,refreshPosition,submit});
const read=()=>fetch('/api/world/world63/society?feed=police',{cache:'no-store'}).then(r=>r.json());
const world63Phone=installWorld63Phone({link:$('world63PhoneLink'),dialog:$('streetPhoneDialog'),frame:$('streetPhoneFrame'),button,scope:()=>role,refreshPosition,submit,fetchDesk:read,submitPolice:gate});
const daily=everyday({classNow:()=>null,button,modal:$('placeNote'),tell,stop,clearInput,location:()=>({room:'street',x:1234,y:5678}),people:()=>[],state:()=>({me:{},paused:false,now:1000000}),sceneActions:group=>group==='scene'?[{label:'游戏报警 · 请求协助',command:{type:'legal',op:'call',kind:'help'}},{label:'游戏报警 · 现场险情',command:{type:'legal',op:'call',kind:'hazard'}}]:[],post:(a,o)=>gate(a,o)});
$('everyday').onclick=()=>daily.gestures();$('cancelAction').onclick=()=>$('placeNote').close();$('closePhone').onclick=()=>$('streetPhoneDialog').close();
${fixture.newPhoneHandler}
window.pollRole=()=>world63Phone();window.init=true;`;
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(testHTML);return}
  if(u.pathname==='/fixture-ui.mjs'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(browserCode);return}
  if(u.pathname!=='/api/world/world63/society'){res.writeHead(404);res.end();return}
  const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value))};
  if(req.method==='GET'&&u.searchParams.get('feed')==='police'){json(200,await caseDesk(db,state,'fixture-player',{worldMs:state.now,paused:false},true));return}
  if(req.method!=='POST'){json(405,{error:'method'});return}
  const requestNo=++requests;let raw='';for await(const b of req)raw+=b;const a=JSON.parse(raw);lastPayload=a;
  const nowMode=mode,wait=delayed;
  if(nowMode.endsWith('-hold'))await new Promise(resolve=>holds.set(requestNo,resolve));
  else if(wait)await new Promise(r=>setTimeout(r,wait));
  if(nowMode==='deny'||nowMode==='deny-hold'){json(403,{error:'该独立验收入口未获准此项写入',code:'qa-manufacturing-scope-required'});return}
  if(typeof a.request!=='string'||a.type!=='legal'||a.op!=='call'||Object.keys(a).sort().join(',')!=='kind,op,request,type'){json(400,{error:'fixture shape'});return}
  try{const message=recordPoliceCall(state,'fixture-player',originalRole,a,presence,(v,msg)=>{if(!v)throw Error(msg)},true);writes++;json(200,{me:{history:[message]}})}
  catch(e){json(409,{error:e.message})}
 }catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}))}
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-dev-shm-usage']});
const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const wait=async fn=>{const deadline=Date.now()+15000;while(Date.now()<deadline&&!fn())await new Promise(r=>setTimeout(r,25));assert.ok(fn(),'condition timeout')};
const openAction=async()=>{await page.getByRole('button',{name:'动作',exact:true}).click();await page.getByRole('button',{name:'场景行动',exact:true}).click()};
const help=()=>page.getByRole('button',{name:'游戏报警 · 请求协助',exact:true});
const phone=()=>page.locator('#streetPhoneDialog');
const status=page.locator('#world63PoliceStatus');
try{
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.waitForFunction(()=>window.init);
 assert.equal(await page.locator('#streetPhoneFrame').count(),0);
 // Root's observed denial must display waiting + actual error, never fake
 // success, and unlock after the response. The exact real server owner
 // is not called for this intentionally restricted fixture path.
 mode='deny-hold';delayed=0;await openAction();await help().click();await wait(()=>holds.has(1));
 await page.waitForFunction(()=>document.querySelector('#body').textContent.includes('等待正式回执'));
 assert.equal(await help().isDisabled(),true);assert.equal(writes,0);assert.equal(requests,1);
 releaseHeld(1);await page.waitForFunction(()=>document.querySelector('#body').textContent.includes('该独立验收入口未获准'));
 assert.equal(await help().isDisabled(),false);assert.equal(writes,0);assert.equal(requests,1);
 await page.getByRole('button',{name:'关闭动作',exact:true}).click();
 // A legitimate report goes through original real call owner once. During
 // its network wait a second phone entry cannot emit another POST.
 mode='normal-hold';delayed=0;await openAction();await help().click();await wait(()=>holds.has(2));
 assert.equal(await page.getByRole('button',{name:'游戏报警 · 现场险情',exact:true}).isDisabled(),true);
 await page.getByRole('button',{name:'关闭动作',exact:true}).click();
 await page.getByRole('button',{name:'备用手机',exact:true}).click();await phone().waitFor({state:'visible'});
 const hazard=phone().getByRole('button',{name:'现场险情',exact:true});await hazard.waitFor({state:'visible'});
 await hazard.click();await page.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('已有游戏接警请求正在处理'));
 assert.equal(requests,2);assert.equal(writes,0);releaseHeld(2);
 await wait(()=>writes===1);
 await phone().getByRole('button',{name:'刷新接警记录',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#world63PoliceReceipt').textContent.includes('请求协助 · 已记录，待核实 · 已附游戏内位置'));
 assert.equal(originalRole.policeCall.number,1);assert.equal(originalRole.policeCall.subjectScope[0],2);assert.equal(originalRole.policeCall.dispatch,undefined);
 assert.equal(Object.keys(lastPayload).sort().join(','),'kind,op,request,type');
 assert.ok(!(await phone().innerText()).includes('fixture-alias-private')&&!(await phone().innerText()).includes('1234'));
 // Slow legitimate phone operation is visibly pending, not duplicated.
 state.now+=180001;mode='normal-hold';delayed=0;const property=phone().getByRole('button',{name:'财物纠纷',exact:true});await property.click();await wait(()=>holds.has(3));
 await page.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('请求仍待确认'),{},{timeout:10000});
 assert.equal(await property.isDisabled(),true);assert.equal(requests,3);assert.equal(writes,1);releaseHeld(3);
 await page.waitForFunction(()=>document.querySelector('#world63PoliceReceipt').textContent.includes('财物纠纷 · 已记录，待核实'),{},{timeout:12000});
 assert.equal(writes,2);assert.equal(originalRole.policeCall.number,2);
 // Identity changes while synchronizing position: no POST, no false
 // record, and an existing private role's phone is closed.
 await page.evaluate(()=>window.setPositionDelay(500));await hazard.click();
 await page.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('同步位置'));
 await page.evaluate(()=>{window.setRole('fixture-role-B');window.pollRole()});
 await phone().waitFor({state:'hidden'});await new Promise(r=>setTimeout(r,600));assert.equal(requests,3);
 await page.evaluate(()=>{window.setRole('fixture-role-A');window.setPositionDelay(0);window.setNetFailure(true)});
 await page.getByRole('button',{name:'备用手机',exact:true}).click();
 await phone().getByRole('button',{name:'请求协助',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('#world63PoliceStatus').textContent.includes('请求结果未确认'));
 assert.equal(requests,3);assert.equal(writes,2);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({pass:true,viewport:[390,844],actualPatchedClientModules:2,actualExtractedCallOwner:true,actualExtractedOwnDesk:true,httpPosts:requests,syntheticCallWrites:writes,deniedPosts:1,serverDispatchCreated:false,productionWrites:0,tests:['explicit denial','cross-entry lock','real authorized normal call and own receipt','slow pending','role change before submit','network uncertainty','both phone buttons/no removed-iframe exception']}));
}finally{for(const go of holds.values())go();holds.clear();await browser.close();await new Promise(r=>server.close(r))}
