import assert from 'node:assert/strict';
import test from 'node:test';
import {governmentSafetyContext,mountMunicipalSafetySlot} from './city2d-g10-municipal-safety-slot.js';

const scope='a'.repeat(64),now=1700000000000,band={lower:5,upper:9};
const data=()=>({preview:false,readOnly:true,paused:false,worldVersion:10,now,visualReturnScope:scope,
 me:{cid:'PRIVATE_OWN_FIXTURE_CID',generation:1,role:1,firm:0,work:{offSite:false,done:false}},
 municipal:{available:true,mayReview:0}});
const context=()=>({data:data(),city:0,signedIn:true,live:true});
const response=(version=10,extra={})=>({ok:true,audience:'government-current-city',area:{city:0},
 snapshot:{worldVersion:version,processedWorldMs:now},coverage:'latest-retained-call-per-character-not-a-complete-history',
 privacy:{smallCellsBelow:5},reports:{countBand:band,progress:{},response:{arrivalsSampleBand:null}},
 closureHistory:{status:'source-checked',coverage:'captured-field-closures-only',coverageUnknown:true,fieldCompletedBand:band,
 response:{sampleBand:band,p50CallToArrival:{lowerGameMinutes:60,upperExclusiveGameMinutes:null},p50DispatchToArrival:{lowerGameMinutes:5,upperExclusiveGameMinutes:10}}},
 privateOther:'PRIVATE_SERVER_UNKNOWN_FIELD',...extra});
function fixture(){
 const events=new Map();
 const node=(tag)=>({tag,ownerDocument:doc,children:[],textContent:'',hidden:false,disabled:false,
  append(...n){this.children.push(...n)},replaceChildren(...n){this.children=n}});
 const doc={hidden:false,createElement:node,addEventListener(k,f){events.set(k,f)},removeEventListener(k){events.delete(k)}};
 const root=node('root'),walk=n=>[n,...n.children.flatMap(walk)],text=()=>walk(root).filter(n=>!n.hidden).map(n=>n.textContent).join('\n');
 let view=context(),listener=null,subscribed=0,unsubscribed=0;
 const subscribe=fn=>{listener=fn;subscribed++;return ()=>{listener=null;unsubscribed++}};
 const args={root,readWorld:()=>view,subscribeWorld:subscribe,ownerEnabled:true};
 const button=label=>walk(root).find(n=>n.tag==='button'&&n.textContent===label&&!n.hidden);
 return {root,doc,args,text,button,view:()=>view,update:fn=>{view=fn(view);listener?.()},
  listenerCount:()=>[subscribed,unsubscribed],fire:k=>events.get(k)?.()};
}
const deferred=()=>{let resolve;const p=new Promise(r=>resolve=r);return {p,resolve}};

test('existing formal world view alone is necessary local context; no public, stale, other-city, off-duty or synthetic view',()=>{
 const u=context();
 assert.equal(governmentSafetyContext(u).worldVersion,10);
 assert.equal(governmentSafetyContext({...u,signedIn:false}),null);
 assert.equal(governmentSafetyContext({...u,city:1}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,paused:true}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,preview:true}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,readOnly:false}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,me:{...u.data.me,role:0}}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,me:{...u.data.me,work:{offSite:true}}}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,me:{...u.data.me,cid:null}}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,me:{...u.data.me,generation:undefined}}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,me:{...u.data.me,generation:null}}}),null);
 assert.equal(governmentSafetyContext({...u,data:{...u.data,worldVersion:0}}),null);
});

test('disabled owner slot clears old contents, does not subscribe or fetch; valid slot only requests on click',async()=>{
 const f=fixture();f.root.textContent='';f.root.children=[{tag:'p',textContent:'old private statistics',children:[]}];
 let calls=0;
 const off=mountMunicipalSafetySlot({...f.args,ownerEnabled:false,fetchImpl:()=>{calls++;throw Error('should not fetch')}});
 assert.equal(f.text(),'');off.dispose();assert.deepEqual(f.listenerCount(),[0,0]);
 const live=mountMunicipalSafetySlot({...f.args,fetchImpl:async(url,options)=>{
  calls++;assert.equal(url,'/api/world/world63/society?feed=government-public-safety&city=0');assert.equal(options.method,'GET');
  assert.equal(options.cache,'no-store');assert.equal(options.headers['X-Xile-Visual-Scope'],scope);
  assert.equal(options.headers['X-Xile-World-Version'],'10');
  assert.ok(!JSON.stringify(options).includes('PRIVATE_OWN_FIXTURE_CID'));
  return Response.json(response());
 }});
 assert.equal(calls,0);assert.equal(await f.button('核对本市治安统计').onclick(),true);assert.equal(calls,1);
 assert.match(f.text(),/历史采集的现场处理完成/);assert.match(f.text(),/至少 60 游戏分钟/);
 assert.match(f.text(),/覆盖率未知/);assert.match(f.text(),/不能相加/);assert.match(f.text(),/世界版本 10/);
 assert.doesNotMatch(f.text(),/PRIVATE_|0 人在岗/);
 f.button('关闭治安统计').onclick();
 assert.doesNotMatch(f.text(),/历史采集的现场处理完成|5–9/);
 live.dispose();assert.equal(f.text(),'');assert.deepEqual(f.listenerCount(),[1,1]);
});

test('snapshot current version changes while response pending; abort/discard old, permit current request and clear after authority change',async()=>{
 const f=fixture(),requests=[];
 const ui=mountMunicipalSafetySlot({...f.args,fetchImpl:async()=>{const x=deferred();requests.push(x);return x.p}});
 const old=f.button('核对本市治安统计').onclick();
 f.update(v=>({...v,data:{...v.data,worldVersion:11}}));
 assert.equal(f.button('核对本市治安统计').disabled,false);
 const fresh=f.button('核对本市治安统计').onclick();
 requests[1].resolve(Response.json(response(11)));assert.equal(await fresh,true);
 assert.match(f.text(),/世界版本 11/);
 requests[0].resolve(Response.json(response(10,{reports:{countBand:{lower:15,upper:19}}})));
 assert.equal(await old,false);assert.match(f.text(),/世界版本 11/);assert.doesNotMatch(f.text(),/15–19/);
 f.update(v=>({...v,data:{...v.data,me:{...v.data.me,role:0}}}));
 assert.equal(f.text(),'');assert.equal(f.button('核对本市治安统计'),undefined);
 ui.dispose();
});

test('small samples and unknown historical source never expose timings; stale payload and disposal clear',async()=>{
 const f=fixture();
 let reply=response(10,{closureHistory:{status:'source-checked',coverage:'captured-field-closures-only',coverageUnknown:true,
  fieldCompletedBand:null,response:{sampleBand:null,p50CallToArrival:{lowerGameMinutes:60,upperExclusiveGameMinutes:null},p50DispatchToArrival:{lowerGameMinutes:5,upperExclusiveGameMinutes:10}}}});
 const ui=mountMunicipalSafetySlot({...f.args,fetchImpl:async()=>Response.json(reply)});
 await f.button('核对本市治安统计').onclick();assert.doesNotMatch(f.text(),/至少 60 游戏分钟/);
 reply=response(9);assert.equal(await f.button('核对本市治安统计').onclick(),false);assert.match(f.text(),/统计来源或范围未核验/);
 reply=response(11);assert.equal(await f.button('核对本市治安统计').onclick(),false);assert.doesNotMatch(f.text(),/5–9/);
 reply=response(10,{snapshot:{worldVersion:10,processedWorldMs:now+1}});assert.equal(await f.button('核对本市治安统计').onclick(),false);
 reply=response(10);assert.equal(await f.button('核对本市治安统计').onclick(),true);
 f.doc.hidden=true;f.fire('visibilitychange');assert.doesNotMatch(f.text(),/5–9/);
 ui.dispose();assert.equal(f.text(),'');
});
