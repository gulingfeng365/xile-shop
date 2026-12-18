// UI-only check of existing admitted game care, using the original clock,
// personal incident projection, society consumer and hospital dialog.
// No action to enter, complete or otherwise modify care is submitted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const incident=read('site/city2d-incident.js'),society=read('site/city2d-society.js'),
 model=read('development/society/incidents.mjs'),html=read('site/open-world.html');
function cut(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,a);assert.equal(s.split(a).length,2,a);return s.slice(i,j);
}
const clean=s=>s.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const clockClient=new Function('shiftMs',clean(read('site/city2d-world-calendar.js'))+
 '\nreturn {createWorldSceneClock,readPublicClock,readWorldCalendar};')(21_600_000);
const clockWorker=new Function('readWorldCalendar',clean(read('development/society/world-clock-contract.mjs'))+
 '\nreturn {admittedWorldClock,trafficClockProjection};')(clockClient.readWorldCalendar);
const projectOwn=new Function('habitView','family','additionalFamily',
 clean(cut(model,'export function incidentView(s,p,id){','function history(p,entry)'))+
 '\nreturn incidentView;')(()=>({}),()=>[],()=>[]);
const checkTime=String.raw`check(choice==='finish'&&s.now>=e.due,'尚未到办理时间');`;
assert.equal(model.split(checkTime).length,2);
const permits=new Function('choice','s','e','check',checkTime);

const bridge=cut(society,'   cab.observe(data.me.tram);','   const work=data.me.work||data.me.assignment');
const connect=new Function('cab','incident','data','world63OwnerPlay','world63ReadOnly','effortClockAccepted','readPublicClock',bridge);
const dialogSrc=clean(incident.slice(incident.indexOf('export function incidentDialog(')));
assert.ok(dialogSrc.startsWith('function incidentDialog('));
const epoch=1700000000000,due=epoch+100_000;
const own={generation:2,cid:'fixture-current-game-role',health:63,display:'测试角色',
 incident:{stage:'hospital',city:0,number:4,start:due-1_200_000,due,detail:'已进入游戏照护'}};
const another={generation:1,cid:'fixture-other-game-role',health:94};
function packet(worldMs,{player=own,paused=false,missing=false,mismatched=false,otherProof=false}={}){
 const s={now:epoch,people:{first:own,second:another}},id=player===own?'first':'second';
 const base=projectOwn(s,player,id);
 const clock=clockWorker.trafficClockProjection(clockWorker.admittedWorldClock({worldMs,
  protocol:'world63-dual-phase-v1',motionMs:worldMs-epoch+500,revision:5,rate:paused?0:1.5,paused},{dual:true}));
 return {...base,me:otherProof?another:player,now:s.now,paused:mismatched?!paused:paused,
  worldLifePolicy:{mortality:'disabled'},...(missing?{}:{trafficClock:clock})};
}
function fixture(){
 const ids=['incident','incidentChoices','incidentNote','incidentArt','incidentTitle','incidentBody','incidentClock'];
 for(const id of ids)assert.ok(html.includes('id="'+id+'"'));
 const classes=new Set(),posts=[],travels=[];
 class El{
  constructor(){this.hidden=true;this.children=[];this.textContent='';this.dataset={};this.attrs={}}
  append(...v){this.children.push(...v)}
  replaceChildren(){this.children=[]}
  querySelectorAll(k){return this.children.filter(n=>n.tag===k)}
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  getContext(k){assert.equal(k,'2d');return {setTransform(){}}}
 }
 const nodes=Object.fromEntries(ids.map(x=>[x,new El()])),doc={
  getElementById:id=>nodes[id],createElement:k=>Object.assign(new El(),{tag:k}),
  body:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)}}};
 let frame,id=0,now=0;
 const raf=fn=>{frame=fn;return ++id},cancel=()=>{frame=null},perf={now:()=>now};
 // Actual clock/control/status routes; art is irrelevant to the current gate.
 const attach=new Function('$','document','requestAnimationFrame','cancelAnimationFrame','performance',
  'station','address',dialogSrc+'\nreturn incidentDialog;');
 const app=attach(doc.getElementById,doc,raf,cancel,perf,()=>{},
   (city,kind)=>({name:kind===4?'游戏医院':'游戏公共服务台'}))(
  command=>posts.push(command),place=>travels.push(place.name),()=>{});
 const clock=clockClient.createWorldSceneClock(),cab={observe(){}};
 return {nodes,posts,travels,classes,
  observe(data,official=true){
   const okay=official&&clock.observe(data.trafficClock,data.calendar,now);
   connect(cab,app,data,official,false,okay,clockClient.readPublicClock)
  },
  at(t){now=t;const next=frame;if(next)next(t)},
  find:()=>nodes.incidentChoices.children.find(b=>b.textContent==='办理出院'),
  text:()=>nodes.incidentBody.textContent,clockText:()=>nodes.incidentClock.textContent};
}

test('real official 1.5× game clock needs a current server sample at the due time, not the old browser 50× extrapolation',()=>{
 const f=fixture(),first=packet(epoch);f.observe(first);assert.equal(f.nodes.incident.hidden,false);
 assert.equal(f.find(),undefined);
 f.at(3000);
 assert.throws(()=>permits('finish',{now:epoch+4500},own.incident,(ok,m)=>assert.ok(ok,m)));
 assert.equal(f.find(),undefined,'first broken boundary: old local estimate prematurely renders the original discharge action');
 assert.match(f.text(),/仍在游戏留观.*暂不能办理出院或普通行动/);
 assert.match(f.clockText(),/上次核验：约 67 秒后可办理/);
 f.observe(packet(due-1));f.at(3100);assert.equal(f.find(),undefined);
 f.observe(packet(due));f.at(3200);assert.ok(f.find());
 assert.doesNotThrow(()=>permits('finish',{now:due},own.incident,(ok,m)=>assert.ok(ok,m)));
 assert.match(f.text(),/游戏时间已到.*后续流程结束前仍不能普通行动/);
 assert.ok(f.classes.has('handling'));
 // Neither a stale visible button nor time spent locally sends anything.
 const oldButton=f.find();f.at(15101);assert.equal(f.find(),undefined);
 assert.match(f.clockText(),/等待游戏时钟核对/);
 oldButton.onclick();assert.deepEqual(f.posts,[]);
});

test('absent, mismatched, paused or other-role clock projection cannot enable game discharge',()=>{
 for(const options of [{missing:true},{mismatched:true},{paused:true},{otherProof:true}]){
  const f=fixture();f.observe(packet(due+1,options));f.at(3000);
  assert.equal(f.find(),undefined);assert.ok(f.classes.has('handling'));
  assert.match(f.text(),/暂不能办理出院|尚未确认可出院/);assert.deepEqual(f.posts,[]);
 }
 const f=fixture();f.observe(packet(due));const old=f.find();assert.ok(old);
 f.observe(packet(due+1,{player:another}));assert.equal(f.nodes.incident.hidden,true);
 old.onclick();assert.deepEqual(f.posts,[]);
});

test('original unversioned game preview keeps its old timing and copy',()=>{
 const f=fixture();f.observe(packet(epoch),false);f.at(3000);
 assert.ok(f.find());assert.match(f.text(),/治疗结束后将移交民警/);
 assert.doesNotMatch(f.text(),/等待核对游戏时间/);assert.deepEqual(f.posts,[]);
});
