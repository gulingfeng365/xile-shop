import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL('../site/city2d-'+name+'.js',import.meta.url),'utf8');
const transit=read('transit'),rail=read('rail-resume').replace(/\bexport /g,'');
const cut=(a,b)=>transit.slice(transit.indexOf(a),transit.indexOf(b,transit.indexOf(a)));
const hudCode=cut('export function railJourneyHud','export function transport').replace('export ','');
const nextCode=cut('  async function next(){','  let interfere;');
const frameCode=cut('  draw(line.mode,line.color,null,t=>{',' function carsPage(){').trimEnd().slice(0,-1);
const setup=`
const line={mode,name:mode==='高铁'?'G102':'K102'},leg={from:'喜乐西站',to:'松泽湖站',line};
const railTrip={id:'active',generation:1,departMotion:100,arriveMotion:1100};
let finishing=false,boardingPending=false,metroRide=null,interfere=null,start=100,wait=0,phase=null,controls=null,railRatio=null;
let route={line:line.name},trip=[leg],boarded=true,from=leg.from,alight=false;
const progress={value:0,max:1000,title:'',get position(){return this.value/this.max}};
const heading={textContent:mode+' · '+line.name};
let pendingTick,tracked=null,arrivalCalls=0,arrived=false,cleared=false,retry,returned;
class Node{
 children=[];attributes={};textContent='';
 ownerDocument={createElement:()=>new Node()};
 setAttribute(k,v){this.attributes[k]=v} getAttribute(k){return this.attributes[k]??null}
 addEventListener(){} append(...nodes){this.children.push(...nodes)} replaceChildren(...nodes){this.children=nodes}
}
const world=new Node(),dialog=new Node(),panel=new Node(),game={dataset:{follow:1}};
dialog.close=()=>{};
const railHud=railJourneyHud(world),hud=railHud.element,bar=hud.children[0],left=bar.children[2];
railHud.show(panel,{name:line.name,to:leg.to,remaining:1});
let turnRail=()=>{},drag=null;
const track=v=>{tracked=v;cleared=v===null},releaseKeys=()=>{},leave=()=>{};
const stops=new Map([[leg.to,{name:leg.to}]]);
const arrive=(point,m)=>{arrived=true;returned=[point.name,m]};
const departureReady=()=>ready;
const draw=(_,__,___,f)=>pendingTick=f;
const railRecord=()=>({railHistory:[]}),journey=Promise.resolve();
const confirmed={id:railTrip.id,generation:1,line:line.name,to:leg.to},stale={...confirmed,id:'wrong'};
const railLife=async()=>{
 arrivalCalls++;
 if(replyCase==='pending')return new Promise(()=>{});
 if(replyCase==='wrong')return {me:{railHistory:[stale]}};
 if(replyCase==='confirmed')return {me:{railHistory:[confirmed]}};
 return null;
};
const setTimeout=f=>{retry=f};
const paintRailPosition=()=>track({line:route.line,ratio:railRatio});
const paintCabinRest=undefined,paintCabinInquiry=undefined,paintCabinWindow=undefined;
`;
const inspect=`
const snapshot=()=>({left:left.textContent,arrivalStyle:left.getAttribute('data-rail-arrival-pending'),
 accessible:bar.getAttribute('aria-label'),hidden:hud.hidden,
 collapsed:hud.children[1].hidden,progress:progress.value,tracked,arrivalCalls,arrived,
 cleared,follow:game.dataset.follow,finishing,retry:!!retry,returned});
return async()=>{pendingTick(550);const before=snapshot();pendingTick(1420);
 await Promise.resolve();await Promise.resolve();await Promise.resolve();return {before,after:snapshot()}};
`;
const run=new Function('mode','replyCase','ready',[rail,hudCode,setup,nextCode,frameCode,inspect].join('\n'));
for(const [mode,result,ready,label,requests,retry] of [
 ['高铁','missing',true,'等待到站确认',1,true],
 ['普通铁路','wrong',true,'等待到站确认',1,true],
 ['高铁','pending',true,'等待到站确认',1,false],
 ['普通铁路','pending',false,'正在同步，尚未确认到站',0,false]
]){
 const {before,after}=await run(mode,result,ready)();
 assert.equal(before.left,'剩 1 站');
 assert.equal(before.arrivalStyle,'false');
 assert.equal(after.left,label);
 assert.equal(after.arrivalStyle,'true');
 assert(after.accessible.includes(label));
 assert.equal(after.collapsed,true);
 assert.equal(after.hidden,false);
 assert.equal(after.progress,1000);
 assert.deepEqual(after.tracked,before.tracked);
 assert.equal(after.follow,1);
 assert.equal(after.cleared,false);
 assert.equal(after.arrived,false);
 assert.equal(after.arrivalCalls,requests);
 assert.equal(after.retry,retry);
}
const {after:confirmed}=await run('高铁','confirmed',true)();
assert.equal(confirmed.hidden,true);
assert.equal(confirmed.cleared,true);
assert.deepEqual(confirmed.returned,['松泽湖站','高铁']);

const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const wrapped=css.match(/@media \(max-width:680px\), \(pointer:coarse\) and \(orientation:landscape\) and \(max-height:500px\)\{\s*\.railJourneyRemaining\[data-rail-arrival-pending="true"\]\{([^}]+)}/);
assert(wrapped,'only the pending status gets a compact-screen rule');
for(const property of ['flex:0 1 auto','min-width:0','white-space:normal','overflow-wrap:anywhere'])assert(wrapped[1].includes(property));
assert.match(css,/#trainHud button\{\s*padding:[^}]*min-width:44px;min-height:44px/);
assert.match(css,/\.railJourneyNumber,\.railJourneyRemaining\{flex:none;white-space:nowrap}/);
