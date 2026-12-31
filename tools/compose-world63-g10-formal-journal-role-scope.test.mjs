import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {composeJournalScope,hostHash} from './compose-world63-g10-formal-journal-role-scope.mjs';
const source=readFileSync(process.env.XILE_JOURNAL_SOC,'utf8');
const journal=readFileSync(process.env.XILE_JOURNAL_MODULE,'utf8');
const composed=composeJournalScope(source);
const hash=s=>createHash('sha256').update(s).digest('hex');
const tick=()=>new Promise(r=>setImmediate(r));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}
const payload=name=>({coverage:'recorded-only',appointmentHistory:[{name,at:1,status:'kept'}],employmentHistory:[],lineageHistory:[],legalHistory:[]});
function fixture(s){
 const token='a'.repeat(64),requests=[];
 let box;
 const el=(parent,tag,textContent='')=>{const node={tag,textContent,isConnected:true,children:[],dataset:{},setAttribute(){}};if(parent)parent.children.push(node);return node};
 const button=(parent,label,onclick,disabled=false)=>Object.assign(el(parent,'button',label),{onclick,disabled});
 function invalidate(node){node.isConnected=false;node.children.forEach(invalidate)}
 const card=(name,detail)=>{if(box)invalidate(box);box=el(null,'article');el(box,'b',name);el(box,'p',detail);return box};
 const fetch=(url,options)=>{const d=deferred();requests.push({url,options,...d});return d.promise};
 const ctx={world63OwnerPlay:true,world63ReadOnly:false,sessionRejected:false,document:{hidden:false},dialog:{open:true},tab:3,
  visualReturnScope:token,roleGeneration:r=>r.me?.generation??r.life?.generation,
  data:{visualReturnScope:token,me:{cid:'synthetic-a',generation:2},life:{generation:2},trafficClock:{epoch:'world-a'},firms:[]},
  card,el,button,fetch,AbortController,AbortSignal,readPublicClock:()=>null,readWorldCalendar:()=>null,npcWorldTime:()=>0,
  open(){ctx.dialog.open=true},show(n){ctx.tab=n;ctx.render()},sync(){},jobAt:()=>null,render(){ctx.renderJournal()}
 };
 vm.createContext(ctx);
 vm.runInContext(journal.replace(/^import .*;\n/m,'').replaceAll('export function','function'),ctx);
 const range=s.slice(s.indexOf(' const journal=world63OwnerPlay?createJournalReader'),s.indexOf('\n if(journal){',s.indexOf(' const journal=world63OwnerPlay?createJournalReader')));
 const opener=s.slice(s.indexOf(' function openPersonalJournal(){'),s.indexOf('\n return {open,openPersonalJournal',s.indexOf(' function openPersonalJournal(){')));
 vm.runInContext(range+'\n'+opener,ctx);
 const read=()=>box.children.find(x=>x.tag==='button'&&/个人记录/.test(x.textContent));
 const resolve=(index,value)=>requests[index].resolve({ok:true,json:async()=>value});
 const texts=node=>[node.textContent,...node.children.flatMap(texts)].join(' ');
 const role=(cid='synthetic-b',gen=2,epoch='world-a',scope=token)=>{ctx.data={...ctx.data,me:{cid,generation:gen},life:{generation:gen},trafficClock:{epoch},visualReturnScope:scope}};
 return {ctx,requests,read,resolve,text:()=>texts(box),box:()=>box,role};
}
test('actual R838 late personal record and previously read record reused in a changed role context',async()=>{
 const f=fixture(source);f.ctx.render();const old=f.read();old.onclick();assert.equal(f.requests.length,1);
 f.role();f.resolve(0,payload('synthetic role A visit'));await tick();
 assert.match(f.text(),/synthetic role A visit/);
 f.ctx.render();assert.match(f.text(),/synthetic role A visit/);
 old.onclick();assert.equal(f.requests.length,2,'detached old button reads again');
 f.resolve(1,payload('synthetic role B visit'));await tick();
});
test('changed role, generation or epoch refuse old record and callback, then valid same-role read',async()=>{
 for(const change of [f=>f.role(),f=>f.role('synthetic-a',3),f=>f.role('synthetic-a',2,'world-b')]){
  const f=fixture(composed.output);f.ctx.render();const old=f.read();old.onclick();
  change(f);f.ctx.render();assert.equal(f.requests[0].options.signal.aborted,true);
  f.resolve(0,payload('synthetic old record'));await tick();assert.doesNotMatch(f.text(),/synthetic old record/);
  old.onclick();assert.equal(f.requests.length,1);
  f.read().onclick();assert.equal(f.requests.length,2);f.resolve(1,payload('synthetic new record'));await tick();
  assert.match(f.text(),/synthetic new record/);
  f.ctx.render();assert.match(f.text(),/synthetic new record/);
 }
});
test('late old callback before any new render resets only its old journal and not a later request',async()=>{
 const f=fixture(composed.output);f.ctx.render();f.read().onclick();f.role();
 f.resolve(0,payload('synthetic old record'));await tick();f.ctx.render();assert.doesNotMatch(f.text(),/synthetic old record/);
 f.read().onclick();f.resolve(1,payload('synthetic new record'));await tick();assert.match(f.text(),/synthetic new record/);
});
test('notebook opener fails closed on unverified role and existing reads keep same endpoint/no new ID',async()=>{
 const f=fixture(composed.output);f.ctx.sessionRejected=true;assert.equal(f.ctx.openPersonalJournal(),false);assert.equal(f.requests.length,0);
 f.ctx.sessionRejected=false;f.role('synthetic-b',2,'world-a','b'.repeat(64));assert.equal(f.ctx.openPersonalJournal(),false);assert.equal(f.requests.length,0);
 f.ctx.visualReturnScope='b'.repeat(64);assert.equal(f.ctx.openPersonalJournal(),true);
 assert.equal(f.requests[0].url,'/api/world/world63/society?feed=personal-journal');
 assert.equal(f.requests[0].options.method,'GET');assert.equal(f.requests[0].options.body,undefined);
 f.resolve(0,payload('synthetic own record'));await tick();assert.match(f.text(),/synthetic own record/);
});
test('birth eligibility late return cannot add stale link; current already-admitted role still has its normal link',async()=>{
 const f=fixture(composed.output);f.role('synthetic-a',1);f.ctx.render();
 assert.equal(f.requests[0].url,'/open-world/birth-trial?eligibility');const a=f.box();
 f.role('synthetic-b',1);f.resolve(0,{eligible:true});await tick();
 assert.equal(a.children.some(x=>x.tag==='a'),false);
 f.ctx.render();f.resolve(1,{eligible:true});await tick();const link=f.box().children.find(x=>x.tag==='a');assert.equal(link.href,'/open-world/birth-trial');
 f.role('synthetic-c',1);let blocked=false;link.onclick({preventDefault(){blocked=true}});assert.equal(blocked,true);
});
test('exact actual source pins',()=>{
 assert.equal(hash(source),hostHash);assert.equal(hash(journal),'f0d3e72f346a5a3050443b0ea58532de4978fdcb10732903d6cb935f73a2044d');
 assert.equal(composed.after,'78c854286bb5699896d0f9849c632595bad90d5e1b916adf2426eac8b22f5184');
 assert.throws(()=>composeJournalScope(source+'\n'),/wrong verified/);
});
