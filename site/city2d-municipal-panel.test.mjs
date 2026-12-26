import test from 'node:test';import assert from 'node:assert/strict';import {municipalPanel} from './city2d-municipal-panel.js';
const scope='b'.repeat(64),city=1;
const el=(root,tag,text='')=>{const n={tag,text,children:[],dataset:{}};root.children.push(n);return n};
function fixture(m){const root={children:[]},calls=[];let valid=true;const data={municipal:m,firms:[],paused:false};data.firms[12]={city,sector:0,open:true};const args={data,city,scope,card:(a,b)=>{const c=el(root,'article',a);el(c,'p',b);return c},el,button:(r,t,fn,disabled)=>{const b=el(r,'button',t);b.onclick=disabled?null:fn;return b},sync:q=>calls.push(q),visit:(...x)=>calls.push(x),current:()=>valid};const walk=n=>[n,...n.children.flatMap(walk)];const buttons=()=>walk(root).filter(n=>n.tag==='button');return {root,args,calls,buttons,stop:()=>valid=false}}
test('resident buttons use formal owner submission and current case revision, no reviewer controls',()=>{
 const f=fixture({available:true,ownCases:[{id:7,kind:'identity-copy',city,status:'submitted',revision:2}],queue:[{id:88,city}],mayReview:null});
 assert.equal(municipalPanel(f.args),true);const b=f.buttons();b.find(x=>x.text==='提交居住登记材料').onclick();assert.deepEqual(f.calls[0],{type:'works',op:'municipal-submit',scope,city,kind:'residence-register'});
 assert.equal(b.find(x=>x.text==='提交证件复印材料').onclick,null);
 b.find(x=>x.text==='撤回申请').onclick();assert.deepEqual(f.calls[1],{type:'works',op:'municipal-withdraw',scope,city,caseId:7,revision:2});assert.ok(!b.some(x=>x.text.includes('生成回执')));
 f.stop();b.find(x=>x.text==='提交居住更正材料').onclick();assert.equal(f.calls.length,2);
});
test('actual coordinator view only same-city pending cases; no caller-specified decision or private data',()=>{
 const f=fixture({available:true,ownCases:[],mayReview:city,queue:[{id:22,city,status:'submitted',kind:'residence-register',revision:0},{id:23,city:2,status:'submitted',kind:'identity-copy',revision:0}]});
 municipalPanel(f.args);const b=f.buttons().filter(x=>x.text.includes('生成回执'));assert.equal(b.length,1);b[0].onclick();assert.deepEqual(f.calls[0],{type:'works',op:'municipal-review',scope,city,caseId:22,revision:0});assert.ok(!('decision' in f.calls[0]));
});
test('missing CID or stale scope does not admit any local case action',()=>{const f=fixture({available:false});municipalPanel(f.args);assert.equal(f.buttons().length,0);assert.equal(municipalPanel({...f.args,scope:''}),false)});
