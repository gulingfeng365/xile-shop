import assert from'node:assert/strict';
import{SourceTextModule}from'node:vm';
import{readFileSync}from'node:fs';
import{stage,specification}from'./stage-r1264-verified-guided-metro-default.mjs';
const names=Object.keys(specification),files=process.argv.slice(2);if(files.length!==names.length)throw Error('provide exact guide/game/city source leaves');
const original=new Map(names.map((n,i)=>[n,readFileSync(files[i],'utf8')])),r=stage(original);
for(const n of names){new SourceTextModule(original.get(n));new SourceTextModule(r.leaves.get(n))}
const guide=r.leaves.get(names[0]),game=r.leaves.get(names[1]);
const get=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j).replace(/^export /gm,'')};
const planned=new Function(get(guide,'export function exactPlannedMetroStop','export function createDoorGuide')+';return exactPlannedMetroStop')();
const create=new Function(get(game,'export function createGuidedMetroDefault','function selector')+';return createGuidedMetroDefault')();
// Exact signed original line/stop identities: YD-XL-XLC-YX metro line
// xlu-yd-xl-xlc-main-0001-l2, s9 East14, s10 East06, s1 West62.
const line='xlu-yd-xl-xlc-main-0001-l2',from=line+'-s9',to=line+'-s10',old=line+'-s1';
const gate={exitId:from,stationId:from,lineId:line,passage:false},target={stationId:to,lineId:line,passage:false};
const enter={kind:'enter',exitId:from,lineId:line,stationId:from};
const ride={kind:'ride',lineId:line,from,to};
const journey=[{kind:'walk'},enter,{kind:'wait'},ride];
assert.equal(planned(gate,from,ride,journey,target),to);
const routeBad=[
 [gate,'other',ride,journey,target],
 [{...gate,passage:true},from,ride,journey,target],
 [{...gate,lineId:'wrong'},from,ride,journey,target],
 [{...gate,stationId:'wrong'},from,ride,journey,target],
 [gate,from,ride,[{kind:'passage'},...journey],target],
 [gate,from,ride,[...journey.slice(0,3),{...ride}],target],
 [gate,from,ride,[...journey.slice(1).filter(x=>x!==enter)],target],
 [gate,from,ride,journey,{...target,lineId:'wrong'}],
 [gate,from,ride,journey,{...target,stationId:'wrong'}],
 [gate,from,ride,journey,null],
 [gate,from,null,journey,target],
 [gate,from,ride,[{...enter,exitId:'other'},ride],target]
];
for(const a of routeBad)assert.equal(planned(...a),null);
const token={line,station:from,gate:from,to,scope:'fixture-scope',life:'fixture-life',door:'fixture-door',serial:1,revision:'fixture-revision',manifestDigest:'fixture-digest'};
const owner={},seq=7,proof={kind:'enter',lineId:line,stationId:from,exitId:from,revision:token.revision,manifestDigest:token.manifestDigest,startedMs:100,readyMs:17500};
const entering={stage:'enter',lineId:line,stationId:from,proof,runId:null,toId:null};
const platform={...entering,stage:'platform',status:'platform',blocked:null,toId:old};
const actions=[{id:'choose:'+old,disabled:true},{id:'choose:'+to,disabled:false},{id:'wait',disabled:false},{id:'board',disabled:false}];
const ctx={owner,p:platform,seq,actions,current:i=>i===token,foreground:true,busy:false};
function armed(){const c=create(),request=c.capture(token);assert(c.accepted(request,owner,entering,seq,true));return c}
let c=armed();assert.equal(c.take({...ctx,p:entering}),null);assert.equal(c.take(ctx),'choose:'+to);assert.equal(c.take(ctx),null,'one-shot no retry');
c=armed();assert.equal(c.take({...ctx,busy:true}),null);assert.equal(c.take(ctx),'choose:'+to);
c=armed();c.cancel();assert.equal(c.take(ctx),null,'explicit click');
c=armed();assert.equal(c.take({...ctx,p:{...platform,toId:to}}),null);assert.equal(c.take(ctx),null,'already correct');
for(const bad of [
 {foreground:false},{current:()=>false},{current:()=>{throw Error('stale map')}},
 {owner:{}},{seq:seq+1},{p:{...platform,runId:'wait-existing'}},
 {p:{...platform,status:'waiting'}},{p:{...platform,blocked:'paused'}},
 {p:{...platform,proof:{...proof,exitId:'wrong'}}},{p:{...platform,proof:{...proof,startedMs:101}}},
 {p:{...platform,stationId:to}},{p:{...platform,proof:{...proof,kind:'transfer'}}},
 {p:{...platform,stage:'ride'}},{actions:actions.filter(a=>a.id!=='choose:'+to)},
 {actions:actions.map(a=>a.id==='choose:'+to?{...a,disabled:true}:a)}
]){c=armed();assert.equal(c.take({...ctx,...bad}),null);assert.equal(c.take(ctx),null,'must consume on invalid or explicit state')}
c=create();assert.equal(c.take(ctx),null,'no capture/restored visit');
c=create();let request=c.capture(token);assert(!c.accepted(request,owner,{...entering,proof:{...proof,kind:'transfer'}},seq,true));assert.equal(c.take(ctx),null);
c=create();request=c.capture(token);c.cancel();assert(!c.accepted(request,owner,entering,seq,true));assert.equal(c.take(ctx),null);
c=create();request=c.capture(token);assert(!c.accepted(request,owner,entering,seq,false));assert.equal(c.take(ctx),null);
assert(game.includes("if(choice)void session.transition('ride',{id:choice})"));
assert(game.includes("guide.plannedMetroDefault?.(g)")&&game.includes("guide.plannedMetroDefaultCurrent?.(token)===true"));
console.log('exact signed line/stops 12 wrong route and actual one-shot enter/owner/choice fences, no wait/board/charge; six full exact source leaves parse/inverse');
