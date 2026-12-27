import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installIsolatedLoginUI,isolatedSessionPath} from '../site/city2d-isolated-login-ui.js';
class E extends EventTarget{
 constructor(tag){super();this.tag=tag;this.children=[];this.style={};this.open=false;this.value='';this.attrs={}}
 setAttribute(k,v){this.attrs[k]=v} append(...els){this.children.push(...els)}
 showModal(){this.open=true} close(){this.open=false;this.dispatchEvent(new Event('close'))}
}
const tick=()=>new Promise(r=>setImmediate(r));
function shell(){
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget(),body:new E('body'),hidden:false});
 doc.createElement=tag=>Object.assign(new E(tag),{ownerDocument:doc});
 return {doc,host:doc.createElement('div')}
}
test('actual map entry guard requires both explicit build marker and a single public query flag before requesting optional modules',()=>{
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const fn=source.match(/function privatePilotRequested\(marker,search\)\{[\s\S]*?\n\}/)?.[0];
 assert.ok(fn);const gate=Function('return ('+fn+')')();
 for(const [marker,search] of [[false,'?isolatedPilot=1'],[true,''],[true,'?isolatedPilot=0'],[true,'?isolatedPilot=1&isolatedPilot=1']])assert.equal(gate(marker,search),false);
 assert.equal(gate(true,'?isolatedPilot=1'),true);
 assert.match(source,/const privatePilotOptIn=world63OwnerPlay&&privatePilotRequested\(document.body.hasAttribute\('data-world63-private-motion-pilot'\),location.search\);/);
 const prepare=source.slice(source.indexOf('function preparePrivateMotion(){'),source.indexOf('const world63FixturePlay'));
 const gateAt=prepare.indexOf('if(!privatePilotOptIn)return;');
 assert.ok(gateAt>=0);
 for(const name of ['private-motion','isolated-lake','isolated-login']){
  const imports=[...prepare.matchAll(/import\('\.\/city2d-([a-z-]+)-ui\.js(?:\?v=[\w.-]+)?'\)/g)]
   .filter(m=>m[1]===name);
  assert.equal(imports.length,1,name);
  assert.ok(imports[0].index>gateAt,name+' imported before pilot opt-in');
 }
});
test('ordinary context does not install login UI or make requests with the optional switch off',()=>{
 const {host}=shell();let calls=0;
 assert.equal(installIsolatedLoginUI({host,scope:()=>'a'.repeat(64),canEnter:()=>true,request:()=>calls++}),null);
 assert.equal(host.children.length,0);assert.equal(calls,0)
});
const code='d'.repeat(64);
const ok=()=>Response.json({ok:true,expiresAt:new Date(Date.now()+1800000).toISOString()});
function setup(...responses){
 const {doc,host}=shell();let scope=null,changes=0,active=true;
 const calls=[];
 const ui=installIsolatedLoginUI({enabled:true,host,scope:()=>scope,canEnter:()=>active,onChange:()=>changes++,
 request:async(url,opts)=>{
  assert.equal(url,isolatedSessionPath);assert.equal(opts.method,'POST');assert.equal(opts.credentials,'same-origin');
  assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');assert.equal(opts.headers['Content-Type'],'application/json');
  assert.equal(input.value,'','code cleared before transmission');
  const body=JSON.parse(opts.body);calls.push(body.op);
  if(body.op==='exchange')assert.ok(body.code===code,'test code not submitted exactly');
  else assert.deepEqual(Object.keys(body),['op']);
  const reply=responses.shift();assert.ok(reply,'unexpected request');return typeof reply==='function'?reply():reply
 }});
 const [entry]=host.children,[dialog]=doc.body.children,[heading,note,form,status,logout,close]=dialog.children,[label,submit]=form.children,[input]=label.children;
 return {doc,ui,entry,dialog,form,input,status,logout,close,calls,changes:()=>changes,
  signIn:()=>{scope='a'.repeat(64);ui.refresh()},signOut:()=>{scope=null;ui.refresh()},busy:()=>{active=false}}
}
function submit(h){const e=new Event('submit',{cancelable:true});h.form.dispatchEvent(e);assert.ok(e.defaultPrevented)}
test('normal scope gate, password input with no storage name, one exchange and separate logout',async()=>{
 let finish;const h=setup(()=>new Promise(r=>finish=r),Response.json({ok:true}));
 assert.ok(h.entry.hidden);assert.equal(h.entry.onclick(),false);h.signIn();assert.ok(!h.entry.hidden);
 assert.ok(h.entry.onclick());assert.equal(h.input.type,'password');assert.equal(h.input.autocomplete,'off');
 assert.equal(h.input.name,undefined);assert.equal(h.input.attrs.value,undefined);
 h.input.value=code;submit(h);assert.equal(h.input.value,'');h.input.value=code;submit(h);assert.equal(h.input.value,'');
 assert.deepEqual(h.calls,['exchange']);finish(ok());await tick();assert.equal(h.changes(),1);assert.equal(h.dialog.open,false);
 assert.ok(h.entry.onclick());assert.ok(await h.logout.onclick());assert.equal(h.dialog.open,false);
 assert.equal(h.changes(),2);assert.deepEqual(h.calls,['exchange','logout']);assert.ok(!h.entry.hidden);
 h.signOut();assert.ok(h.entry.hidden)
});
test('invalid/replayed code is cleared and never echoed; background clears unsent input',async()=>{
 const h=setup(Response.json({ok:false,error:'must not display backend response'}, {status:401}));
 h.signIn();h.entry.onclick();h.input.value='bad';submit(h);assert.equal(h.calls.length,0);assert.equal(h.input.value,'');
 h.input.value=code;submit(h);await tick();assert.equal(h.input.value,'');assert.match(h.status.textContent,/未获确认/);
 assert.ok(!h.status.textContent.includes(code)&&!h.status.textContent.includes('must not display'));
 h.input.value='unsent';h.doc.hidden=true;h.doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(h.input.value,'');assert.equal(h.dialog.open,false);assert.deepEqual(h.calls,['exchange'])
});
test('hidden pending exchange is not resubmitted; on return re-read authority once',async()=>{
 let finish;const h=setup(()=>new Promise(r=>finish=r));h.signIn();h.entry.onclick();h.input.value=code;submit(h);
 h.doc.hidden=true;h.doc.dispatchEvent(new Event('visibilitychange'));h.doc.defaultView.dispatchEvent(new Event('pagehide'));
 assert.equal(h.dialog.open,false);finish(ok());await tick();assert.equal(h.changes(),0);
 h.doc.hidden=false;h.doc.defaultView.dispatchEvent(new Event('pageshow'));h.doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(h.changes(),1);assert.deepEqual(h.calls,['exchange']);assert.equal(h.input.value,'')
});
test('another active map modal prevents opening separate login',()=>{
 const h=setup();h.signIn();h.busy();assert.equal(h.entry.onclick(),false);assert.deepEqual(h.calls,[])
});
