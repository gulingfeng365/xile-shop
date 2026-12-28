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
import vm from 'node:vm';
import {once} from 'node:events';
import {patchPoliceSource,undoPoliceSource,R833} from './world63-g10-police-report-feedback.mjs';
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
  requests++;let raw='';for await(const b of req)raw+=b;const a=JSON.parse(raw);lastPayload=a;
  const nowMode=mode,wait=delayed;if(wait)await new Promise(r=>setTimeout(r,wait));
  if(nowMode==='deny'){json(403,{error:'该独立验收入口未获准此项写入',code:'qa-manufacturing-scope-required'});return}
  if(typeof a.request!=='string'||a.type!=='legal'||a.op!=='call'||Object.keys(a).sort().join(',')!=='kind,op,request,type'){json(400,{error:'fixture shape'});return}
  try{const message=recordPoliceCall(state,'fixture-player',originalRole,a,presence,(v,msg)=>{if(!v)throw Error(msg)},true);writes++;json(200,{me:{history:[message]}})}
  catch(e){json(409,{error:e.message})}
 }catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}))}
});
server.listen(0,'127.0.0.1');await once(server,'listening');

// A small deterministic DOM fixture is not a browser and does not test
// CSS, viewport or real rendering. It executes the exact shipped client
// functions and event callbacks over real localhost HTTP.
class Element{
 constructor(tag,id=''){this.tagName=tag.toUpperCase();this.id=id;this.children=[];this.dataset={};this.attrs={};this._text='';this.events={};this.disabled=false;this.hidden=false;this.open=false}
 set textContent(t){this._text=String(t??'');this.replaceChildren()}
 get textContent(){return this._text+this.children.map(c=>c?.textContent??'').join('')}
 append(...rows){for(const r of rows){if(r==null)continue;r.parent=this;this.children.push(r)}}
 replaceChildren(...rows){for(const r of this.children)r.parent=null;this.children=[];if(rows.length)this.append(...rows)}
 contains(el){return this===el||this.children.some(c=>c.contains?.(el))}
 remove(){if(this.parent){const a=this.parent.children;a.splice(a.indexOf(this),1);this.parent=null}if(this.id)nodes.delete(this.id)}
 setAttribute(k,v){this.attrs[k]=String(v);if(k==='id')this.id=String(v)}
 addEventListener(k,f){(this.events[k]??=[]).push(f)}
 add(o){this.append(o)}
 focus(){}
 querySelector(sel){return all(this).find(e=>sel==='select'?e.tagName==='SELECT':sel==='[aria-pressed=true]'?e.attrs['aria-pressed']==='true':false)??null}
 showModal(){this.open=true}
 close(){if(!this.open)return;this.open=false;for(const f of this.events.close??[])f({target:this})}
 click(){if(this.disabled)return;const e={currentTarget:this,target:this,preventDefault(){}};const result=this.onclick?.(e);for(const f of this.events.click??[])f(e);return result}
}
const nodes=new Map(),all=e=>[e,...e.children.flatMap(all)];
const add=(tag,id)=>{const e=new Element(tag,id);nodes.set(id,e);return e};
const action=add('dialog','placeNote'),title=add('h2','title'),body=add('p','body'),rides=add('div','rides'),visit=add('a','visit');
const phone=add('dialog','streetPhoneDialog'),oldPhone=add('iframe','streetPhoneFrame'),link=add('a','world63PhoneLink'),alternate=add('button','streetPhone'),toast=add('output','status');
action.append(title,body,rides,visit);phone.append(oldPhone);
const document={getElementById:id=>nodes.get(id)??null,createElement:tag=>new Element(tag),querySelectorAll:sel=>sel==='#rides [data-police-report]'?all(rides).filter(e=>e.dataset.policeReport):[]};
class Option extends Element{constructor(label,value){super('option');this.textContent=label;this.value=value}}
const $=id=>nodes.get(id)??null,button=(label,onclick)=>{const b=new Element('button');b.type='button';b.textContent=label;b.onclick=onclick;return b};
const context={document,Option,console,performance,setTimeout,clearTimeout,cityNames:['fixture-city'],emotes:Object.fromEntries(['wave','cheer','help','thanks','sorry','quiet','dance','stretch','point','phone','look','rude'].map(k=>[k,[k,k,k]]))};
const api=vm.runInNewContext(ev.replaceAll('export ','')+'\n'+ph.replaceAll('export ','')+'\n({everyday,installWorld63Phone,createMapPoliceSubmission})',context);
let role='fixture-role-A',delayPosition=0,netFailure=false;
const refreshPosition=async()=>{if(delayPosition)await new Promise(r=>setTimeout(r,delayPosition));return true};
const target='http://127.0.0.1:'+server.address().port+'/api/world/world63/society';
const submit=async command=>{if(netFailure)throw Error('fixture-network');const r=await fetch(target,{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({...command,request:crypto.randomUUID()})});return r.json()};
const gate=api.createMapPoliceSubmission({scope:()=>role,refreshPosition,submit});
const read=()=>fetch(target+'?feed=police',{cache:'no-store'}).then(r=>r.json());
const poll=api.installWorld63Phone({link,dialog:phone,frame:oldPhone,scope:()=>role,refreshPosition,submit,fetchDesk:read,button,submitPolice:gate});
const daily=api.everyday({classNow:()=>null,button,modal:action,tell:s=>toast.textContent=s,stop:()=>{},clearInput:()=>{},location:()=>({room:'street',x:1234,y:5678}),people:()=>[],state:()=>({me:{},paused:false,now:1000000}),sceneActions:group=>group==='scene'?[{label:'游戏报警 · 请求协助',command:{type:'legal',op:'call',kind:'help'}},{label:'游戏报警 · 现场险情',command:{type:'legal',op:'call',kind:'hazard'}}]:[],post:(a,o)=>gate(a,o)});
new Function('$','world63OwnerPlay','world63ReadOnly','world63ScopedPlay','clearInput','stop','tell','online',fixture.newPhoneHandler)($,true,false,false,()=>{},()=>{},s=>toast.textContent=s,{refresh:refreshPosition});
const pause=ms=>new Promise(r=>setTimeout(r,ms)),awaitFn=async(fn,limit=3000)=>{const end=Date.now()+limit;while(Date.now()<end&&!fn())await pause(20);assert.ok(fn(),'condition timeout')};
const find=(host,label)=>{const x=all(host).find(e=>e.tagName==='BUTTON'&&e.textContent===label);assert.ok(x,label);return x};
const pStatus=()=>all(phone).find(x=>x.id==='world63PoliceStatus'),receipt=()=>all(phone).find(x=>x.id==='world63PoliceReceipt');
const openAction=()=>{daily.gestures();find(rides,'场景行动').click()};
const help=()=>find(rides,'游戏报警 · 请求协助');
try{
 assert.equal($('streetPhoneFrame'),null);
 mode='deny';delayed=200;openAction();const deny=help().click();
 await awaitFn(()=>body.textContent.includes('等待正式回执'));assert.equal(help().disabled,true);await deny;
 assert.ok(body.textContent.includes('该独立验收入口未获准'));assert.equal(help().disabled,false);assert.equal(writes,0);assert.equal(requests,1);
 action.close();
 mode='normal';delayed=900;openAction();const first=help().click();await awaitFn(()=>requests===2);
 assert.equal(find(rides,'游戏报警 · 现场险情').disabled,true);
 action.close();await alternate.click();assert.equal(phone.open,true);
 await awaitFn(()=>!find(phone,'现场险情').disabled);const duplicate=find(phone,'现场险情').click();await duplicate;
 await awaitFn(()=>pStatus().textContent.includes('已有游戏接警请求正在处理'));assert.equal(requests,2);
 await first;assert.equal(writes,1);await find(phone,'刷新接警记录').click();
 await awaitFn(()=>receipt().textContent.includes('请求协助 · 已记录，待核实 · 已附游戏内位置'));
 assert.equal(originalRole.policeCall.number,1);assert.equal(originalRole.policeCall.subjectScope[0],2);assert.equal(originalRole.policeCall.dispatch,undefined);
 assert.equal(Object.keys(lastPayload).sort().join(','),'kind,op,request,type');
 assert.ok(!phone.textContent.includes('fixture-alias-private')&&!phone.textContent.includes('1234'));
 state.now+=180001;delayed=6600;const slow=find(phone,'财物纠纷').click();
 await awaitFn(()=>pStatus().textContent.includes('请求仍待确认'),8000);assert.equal(find(phone,'财物纠纷').disabled,true);assert.equal(requests,3);
 await slow;assert.equal(writes,2);assert.ok(receipt().textContent.includes('财物纠纷 · 已记录，待核实'));
 delayPosition=400;const changed=find(phone,'现场险情').click();
 await awaitFn(()=>pStatus().textContent.includes('同步位置'));role='fixture-role-B';poll();
 assert.equal(phone.open,false);await changed;assert.equal(requests,3);
 role='fixture-role-A';delayPosition=0;netFailure=true;await alternate.click();
 await awaitFn(()=>!find(phone,'请求协助').disabled);await find(phone,'请求协助').click();
 await awaitFn(()=>pStatus().textContent.includes('请求结果未确认'));assert.equal(writes,2);assert.equal(requests,3);
 console.log(JSON.stringify({pass:true,actualPackedSourceHunks:true,actualClientFunctions:true,realLocalHTTP:true,actualExtractedCallOwner:true,actualExtractedOwnDesk:true,syntheticDomFixture:true,browserTest:false,httpPosts:requests,syntheticCallWrites:writes,deniedPosts:1,caseDispatchCreated:false,productionWrites:0,assertions:['explicit actual HTTP denial','cross-entry lock','legitimate real owner report and own receipt','slow pending','scope change before submit','network uncertainty','removed iframe alternate opener']}))
}finally{await new Promise(r=>server.close(r))}
