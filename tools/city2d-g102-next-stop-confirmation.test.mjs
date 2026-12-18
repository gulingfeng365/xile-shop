import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
const source=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const extract=(a,b)=>{
 const at=source.indexOf(a),last=source.indexOf(b,at+a.length);
 assert.ok(at>=0&&last>at,'source anchors');
 return source.slice(at,last);
};
const bind=new Function('env','seat',
 'let paintCabinInquiry;const {resting,clock,railLife,position,game}=env;'+
 'const details={},add=(_d,_t,textContent)=>({textContent,setAttribute(){}}),'+
 'btn=(_d,textContent,click)=>({textContent,click,disabled:false});const atG102JourneyNeighbor=()=>true;'+
 extract('let inquiryMessage=','      paintCabinInquiry(clock());')+'return {ask,replyLine,paintCabinInquiry};');
const answer='同车旅客：“下一站是松泽湖站。”',station='松泽湖站';
function fixture(recorded){
 const clock={motion:19_999},record={id:'test-g102',arriveMotion:20_000},network={attempts:0};
 if(recorded)record.nextStopInquiry={answer,station};
 let finish;
 const ui=bind({resting:()=>record,clock:()=>clock.motion,position:()=>[376,390],game:{dataset:{cabin:'高铁'}},
  railLife:()=>{network.attempts++;return new Promise(resolve=>{finish=resolve})}
 },{id:record.id,passenger:'同车旅客'});
 return {network,clock,record,...ui,complete:()=>finish({me:{railJourney:{id:record.id,nextStopInquiry:{answer,station}}}})};
}
test('show a saved answer only before arrival; retain the receipt and do not assume arrival',()=>{
 const f=fixture(true);
 f.paintCabinInquiry(19_999);assert.equal(f.replyLine.textContent,answer);
 for(const at of [20_000,20_001]){
  f.paintCabinInquiry(at);assert.equal(f.replyLine.textContent,'等待到站确认。');assert.ok(f.ask.disabled);
 }
 assert.equal(f.record.nextStopInquiry.answer,answer);
 assert.equal(f.network.attempts,0);
});
test('a response arriving after the boundary cannot re-show a stale next stop',async()=>{
 const f=fixture(false);f.paintCabinInquiry(f.clock.motion);
 const pending=f.ask.click();assert.equal(f.network.attempts,1);
 f.clock.motion=20_000;f.complete();
 await pending;assert.equal(f.replyLine.textContent,'等待到站确认。');assert.ok(f.ask.disabled);
 await f.ask.click();assert.equal(f.network.attempts,1);
});
test('a real draw frame with no clock hides the old answer without advancing the trip',()=>{
 const f=fixture(true),drawCode=extract('function draw(mode',' function reset(title)'),
  clockCode=extract('const clockReady=',' const departureReady='),
  args=extract('  draw(line.mode,line.color,null,t=>{',' function carsPage(').match(/},line\.model,controls,([^\n]+)\)\n/);
 assert.ok(args,'actual call-site callback');
 const run=new Function('env','leg','paintCabinInquiry',
  'const {clock,requestAnimationFrame,cancelAnimationFrame,probe}=env;'+
  'const enforcePlatforms=true,hud={hidden:false},dialog={open:false},screen={},flightHud=null;'+
  'const isG102CabinLeg=q=>q===leg,controls=null,line=leg.line;let frame;'+
  clockCode+drawCode+'draw(line.mode,line.color,null,probe,line.model,controls,'+args[1]+');');
 let raf,advances=0;
 f.paintCabinInquiry(f.clock.motion);
 run({clock:()=>f.clock.motion,requestAnimationFrame:callback=>{raf=callback;return 1;},cancelAnimationFrame:()=>{},probe:()=>advances++},
  {line:{name:'G102',mode:'高铁'}},f.paintCabinInquiry);
 raf(0);assert.equal(advances,1);assert.equal(f.replyLine.textContent,answer);
 f.clock.motion=null;raf(16);
 assert.equal(advances,1);assert.equal(f.replyLine.textContent,'正在同步列车时钟。');assert.ok(f.ask.disabled);
 assert.equal(f.network.attempts,0);
});
