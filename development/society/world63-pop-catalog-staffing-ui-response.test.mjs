import assert from 'node:assert/strict';
import test from 'node:test';
import {mountCatalogStaffing} from '../../site/world63-pop-catalog-staffing-ui.js';
function element(doc,tag='div'){
 const e={ownerDocument:doc,tag,children:[],textContent:'',disabled:false,
 setAttribute(){},append(...children){this.children.push(...children)},appendChild(c){this.append(c)},
 replaceChildren(){this.children=[]},querySelectorAll(tag){return this.children.flatMap(c=>[...(c.tag===tag?[c]:[]),...c.querySelectorAll(tag)])},remove(){}};
 return e;
}
function root(){const doc={createElement(tag){return element(doc,tag)}};return element(doc);}
const fixture={ok:true,formal:false,synthetic:true,searchableRoles:204,approvedDemoRoles:12,assigned:0,wagesPaid:0,jobs:[],applicants:[]};
const summarize=r=>r.children[0].children[2].textContent;
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
test('default fetch retains native receiver; protected GET uses real map header and renders',async()=>{
 const original=globalThis.fetch;
 try{globalThis.fetch=async function(url,options){assert.equal(this,globalThis);assert.equal(url,'/api/world/world63/pop-catalog-staffing');assert.equal(options.credentials,'same-origin');assert.equal(options.headers['X-Xile-Map-Mode'],'national-63');return new Response(JSON.stringify({pilot:fixture}))};
 const r=root();mountCatalogStaffing(r,{admitted:true});await wait();assert.match(summarize(r),/可搜索职业 204.*任职 0.*工资 0/);
 }finally{globalThis.fetch=original}
});
test('network, HTTP errors, malformed data render safe diagnostics without provider payload',async()=>{
 for(const [fetcher,pattern] of [
 [async()=>{throw Error('private-uid');},/网络未响应/],
 [async()=>new Response('private-session-body',{status:404}),/HTTP 404/],
 [async()=>new Response('private-session-body',{status:503}),/HTTP 503/],
 [async()=>new Response('not-json private'),/响应格式错误/],
 [async()=>new Response(JSON.stringify({pilot:{...fixture,jobs:null}})),/界面读取异常/],
 [async()=>new Response(JSON.stringify({pilot:{ok:false,reason:'private-uid'}})),/独立数据核验未通过/]
 ]){const r=root();mountCatalogStaffing(r,{admitted:true,fetcher});await wait();assert.match(summarize(r),pattern);assert.doesNotMatch(summarize(r),/private/)}
});
test('unauthorized UI still mounts nothing',()=>{const r=root();assert.equal(mountCatalogStaffing(r,{admitted:false}),null);assert.equal(r.children.length,0)});
