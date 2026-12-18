import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {railMotionProtocol,railwayPassage} from '../site/city2d-rail-resume.js';
const text=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const slice=(a,b)=>{const i=text.indexOf(a),j=text.indexOf(b,i+1);assert.ok(i>=0&&j>i);return text.slice(i,j)};
const hudCode=slice('export function railJourneyHud','export function transport(').replace('export ','');
const draw=slice(' function draw(mode,color,style,update,model,controls,followClockStatus){',' function reset(title)');
const follow=slice("  const followClockStatus=line.mode==='高铁'","  draw(line.mode,line.color,null,t=>{");
class Element extends EventTarget{
 constructor(tag){super();this.tag=tag;this.children=[];this.attributes={}}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 setAttribute(k,v){this.attributes[k]=v}
}
const build=new Function('state','world','railwayPassage',hudCode+'\n'+
 (function(){/*
 const railHud=railJourneyHud(world),hud=railHud.element,flightHud=null;
 const dialog={open:false},screen={},clockReady=()=>Number.isFinite(state.clock),clock=()=>state.clock;
 const next=request=>{state.frame=request;return 1},requestAnimationFrame=next,cancelAnimationFrame=()=>{};
 const leg=state.leg,line=leg.line,railTrip=state.ride,game=state.game,railRecord=()=>state.me;
 let railRatio=null,finishing=false,frame;
 railHud.show({}, {name:line.name,to:leg.to,remaining:1});
 DRAW_SOURCE
 FOLLOW_SOURCE
 draw(line.mode,null,null,t=>{
  railRatio=(t-railTrip.departMotion)/(railTrip.arriveMotion-railTrip.departMotion);
  state.trackCalls.push(t);
 },null,null,followClockStatus);
 return {finish:v=>{finishing=v}};
 */}).toString().split('/*')[1].split('*/')[0].replace('DRAW_SOURCE',draw).replace('FOLLOW_SOURCE',follow));

test('already positioned G102 exterior: missing motion labels stale without repaint or early arrival',()=>{
 const from='喜乐西站',to='松泽湖站',line={mode:'高铁',name:'G102',path:[from,to],seconds:37};
 const ride={id:'existing-test-run',generation:3,line:'G102',from,to,departMotion:100000,arriveMotion:137000,motionProtocol:railMotionProtocol};
 const me={generation:3,railJourney:ride,railHistory:[]};
 const state={clock:null,leg:{line,from,to},ride,me,game:{dataset:{}},trackCalls:[]};
 const world=new Element('div');world.ownerDocument={createElement:tag=>new Element(tag)};
 const ctl=build(state,world,railwayPassage),bar=world.children[0].children[0],left=bar.children[2];
 const step=()=>state.frame(42);
 step();assert.equal(left.textContent,'剩 1 站'); // separate first-frame feature not implemented here
 state.clock=111000;step();assert.equal(left.textContent,'剩 1 站');assert.deepEqual(state.trackCalls,[111000]);
 state.clock=null;step();assert.equal(left.textContent,'位置待同步');
 assert.match(bar.attributes['aria-label'],/下一站：松泽湖站 · 位置待同步/);
 assert.deepEqual(state.trackCalls,[111000]);
 state.game.dataset.cabin='高铁';step();assert.equal(left.textContent,'剩 1 站');
 delete state.game.dataset.cabin;
 state.me={...me,generation:4,railJourney:{...ride,generation:4}};step();assert.equal(left.textContent,'剩 1 站');
 state.me={...me,railJourney:{...ride,departMotion:101000,arriveMotion:138000}};step();assert.equal(left.textContent,'剩 1 站');
 state.me={...me,railHistory:[{id:ride.id,generation:3,line:'G102',to}]};step();assert.equal(left.textContent,'剩 1 站');
 state.me=me;ctl.finish(true);step();assert.equal(left.textContent,'剩 1 站');
 ctl.finish(false);step();assert.equal(left.textContent,'位置待同步');
 state.clock=112000;step();assert.equal(left.textContent,'剩 1 站');assert.deepEqual(state.trackCalls,[111000,112000]);
});
