import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readWorld63ContinuationStatus} from './world63-continuation-read.mjs';
import {world63LifePolicy} from './world63-life-policy.mjs';

const src=readFileSync(new URL('./world63-auth-entry.mjs',import.meta.url),'utf8');
const between=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const make=new Function('readWorld63ContinuationStatus','world63LifePolicy',`
 const headers={},root='/world63-assets/',reply=(error,status)=>Response.json({error},{status});
 const authorizeWorld63=()=> 'synthetic-current-uid';
 const unavailable=()=>Response.json({}, {status:503});
 const state={now:1000,people:{'synthetic-current-uid':{cid:'synthetic-current-cid',generation:3}}};
 const readAuthority=async()=>({ok:true,world:{version:7,processedMs:1000},clock:{worldMs:1001,paused:false},account:null});
 const readState=async()=>({state,version:7});
 const validWorld63=()=>true,view=()=>({associations:{groups:[]},me:{}}),playerProfile=()=>({});
 const readWorld63Epoch=async()=>({request_id:'synthetic-epoch',world_ms:900});
 const trafficClockProjection=()=>({});
 `+between('async function readWorldView(','// This authorizes only a free')+
 src.slice(src.indexOf('export function world63AuthEntry')).replace('export function','function')+
 '\nreturn world63AuthEntry;');
const entry=make(readWorld63ContinuationStatus,world63LifePolicy);
const gate='verified-owner-continuation-read-v1';
test('original authenticated read is unchanged by default; only verified same-life internal source adds a paused anonymous status',async()=>{
 const db={prepare:()=>({bind:()=>({all:async()=>({results:[]})})})};
 let calls=0,last,extra={};
 const trusted=async context=>{calls++;last=context;return {...context,source:gate,readOnly:true,verified:true,state:'eligible-preview',privateReceipt:'not-returned',...extra}};
 const request=(app,flag,method='GET')=>app.fetch(new Request('https://example.invalid/api/world/society?uid=not-the-session&cid=other',{method}),{XILE_DB:db,...flag});
 const baseline=await(await request(entry({}),{})).json();
 const off=await(await request(entry({},{readOwnContinuation:trusted}),{})).json();
 const flagAlone=await(await request(entry({}),{WORLD63_CONTINUATION_READ_SCOPE:gate})).json();
 assert.deepEqual(baseline,off);assert.deepEqual(baseline,flagAlone);assert.equal(calls,0);
 const app=entry({},{readOwnContinuation:trusted}),enabled={WORLD63_CONTINUATION_READ_SCOPE:gate};
 const got=await(await request(app,enabled)).json();
 assert.equal(last.ownerId,'synthetic-current-uid');assert.equal(last.cid,'synthetic-current-cid');
 assert.equal(Object.isFrozen(last),true);
 assert.deepEqual(got,{...baseline,continuationPreview:{readOnly:true,canExecute:false,status:'development-paused'}});
 assert.doesNotMatch(JSON.stringify(got),/privateReceipt|synthetic-current-cid|not-the-session/);
 extra={generation:4};assert.deepEqual(await(await request(app,enabled)).json(),baseline);
 extra={state:'already-recorded'};assert.deepEqual(await(await request(app,enabled)).json(),baseline);
 assert.equal((await request(app,enabled,'POST')).status,405);assert.equal(calls,3);
});
