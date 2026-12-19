import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const {connections}=await import('../site/city2d-hubs.js');
const {railwayPassage,railMotionProtocol}=await import('../site/city2d-rail-resume.js');
const {freshOfficialRailJourneyBinding}=await import('../development/society/rail-native-role-binding.mjs');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const get=cut(read('development/society/world63-auth-entry.mjs'),'async function readWorldView','// This authorizes only a free, local-view ferry pilot.');
const meOnly=cut(read('development/society/model.mjs'),'function playerView','export function view');
const readAfterBoard=new Function('s',`
 const {body,currScope}=s, headers={'Cache-Control':'private, no-store'};
 const clock={worldMs:4001,paused:false,motionMs:151};
 let writes=0;
 const env={XILE_DB:{prepare(sql){if(!sql.trim().startsWith('SELECT')){writes++;throw Error('write via GET')};return {bind:()=>({all:async()=>({results:[]})})}}}};
 const readAuthority=async()=>({ok:true,world:{version:9,processedMs:4000},clock,account:{deposit:700}});
 const readState=async()=>({state:{now:4000,people:{'synthetic-actor':JSON.parse(body)}},version:9}), validWorld63=()=>true;
 const sceneCondition=()=>null,playerProfile=()=>null;
 const readWorld63Epoch=async()=>({world_ms:100}),world63VisualReturnScope=async()=>currScope;
 const trafficClockProjection=c=>c,unavailable=()=>{throw Error('unexpected invalid GET')};
 ${meOnly}
 const view=(state,user)=>({me:playerView(state.people[user],4000),associations:{groups:[]}});
 ${get}
 return {get:()=>readWorldView(env,'synthetic-actor',new URL('http://localhost/'),false,false,false,true,false),writes:()=>writes}
`);
const scope='a'.repeat(64),other='b'.repeat(64);
const ready=(payload,line)=>{
 const me=payload.me,r=me.railJourney;
 return payload.readOnly===true&&!!railwayPassage(r,line,me.generation)&&
  !!r.cid&&r.cid===me.cid&&!!r.worldScope&&r.worldScope===payload.visualReturnScope&&
  payload.trafficClock.motionMs>=r.departMotion&&payload.trafficClock.motionMs<r.arriveMotion;
};
const getBody=async(role,world)=>{
 const body=JSON.stringify(role), fixture=readAfterBoard({body,currScope:world}), res=await fixture.get();
 assert.equal(res.headers.get('Cache-Control'),'private, no-store');assert.equal(fixture.writes(),0);
 assert.equal(JSON.stringify(role),body);
 return res.json();
};
for(const name of ['G102','K102'])test('GET sees only freshly bound '+name+'; old record retained but is not recovery authority',async()=>{
 const line=connections.find(l=>l.name===name),[from,to]=line.path;
 const action={type:'railLife',op:'board',request:'synthetic-'+name,line:name,from,to,cid:'client-ignored',worldScope:other};
 const unbound={id:action.request,line:name,from,to,generation:4,departMotion:100,
  arriveMotion:100+line.seconds*1000,motionProtocol:railMotionProtocol};
 const person={cid:'native-CID',generation:4,wallet:230,railJourney:unbound};
 const stamp=freshOfficialRailJourneyBinding({formal:true,role:person,previous:null,action,worldScope:scope});
 const bound={...person,railJourney:{...unbound,...stamp}};
 const ok=await getBody(bound,scope);
 assert.deepEqual(ok.me.railJourney,bound.railJourney);assert.equal(ok.me.railJourney.cid,'native-CID');
 assert.equal(ok.me.wallet,230);assert.equal(ok.account.deposit,700);
 assert.equal(ready(ok,line),true);
 const legacy=await getBody(person,scope);
 assert.deepEqual(legacy.me.railJourney,unbound);assert.equal(ready(legacy,line),false);
 assert.equal(ready(await getBody(bound,other),line),false);
 assert.equal(ready(await getBody({...bound,generation:5},scope),line),false);
 assert.equal(ready(await getBody({...bound,cid:'different-CID'},scope),line),false);
});
