import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const src=readFileSync(new URL('../site/city2d-transit.js',import.meta.url),'utf8');
const first=src.indexOf('  let alight=false;'),last=src.indexOf('  let interfere;',first);
assert.ok(first>=0&&last>first);
const block=src.slice(first,last);
function ride(mode,legs,verified){
 const notes=[],buttons=[],arrivals=[];
 let settle;const reply=new Promise(resolve=>{settle=resolve});
 const flightHud=null,panel={},leg={from:'喜乐西站',to:'松泽湖站'};
 const line={mode,name:mode==='普通铁路'?'K102':'G102'};
 const result=Function('notes','buttons','arrivals','flightHud','panel','leg','line','legs','verified','reply',`
  let trip=Array.from({length:legs},()=>leg),finishing=false,boarded=verified,from;
  const railRide=['普通铁路','高铁'].includes(line.mode);
  const railTrip=verified?{id:'verified-rail',generation:3}:null,journey=verified?Promise.resolve():null;
  const metroRide=null,railRecord=()=>null,railLife=()=>reply,progress={},hud={hidden:true};
  const stops=new Map([[leg.to,{name:leg.to}]]);
  const note=x=>notes.push(x),btn=(_,textContent,press)=>{const b={textContent,press};buttons.push(b);return b};
  const releaseKeys=null,leave=()=>{},dialog={close(){}},arrive=(stop,mode)=>arrivals.push([stop.name,mode]);
  const enforcePlatforms=false,ride=()=>{},setTimeout=()=>{};
  ${block}
  return {next,progress};
 `)(notes,buttons,arrivals,flightHud,panel,leg,line,legs,verified,reply);
 return {...result,notes,buttons,arrivals,reply:to=>settle({me:{railHistory:[{id:'verified-rail',generation:3,line:line.name,to}]}})};
}

test('verified final railway legs do not offer a false choice to cancel alighting',async()=>{
 for(const mode of ['高铁','普通铁路']){
  const r=ride(mode,1,true);
  assert.deepEqual(r.notes,['到达 松泽湖站 后，确认到站即自动下车。']);
  assert.equal(r.buttons.length,0);
  const pending=r.next();await Promise.resolve();
  assert.deepEqual(r.arrivals,[]);
  r.reply('松泽湖站');await pending;
  assert.deepEqual(r.arrivals,[['松泽湖站',mode]]);
 }
 const wrong=ride('高铁',1,true),pending=wrong.next();wrong.reply('云埠东站');await pending;
 assert.deepEqual(wrong.arrivals,[]);
 assert.equal(wrong.progress.title,'等待到站确认');
});

test('the genuine alighting control remains unchanged on other applicable rides',()=>{
 for(const row of [['高铁',2,true],['高铁',1,false],['公交',2,false],['有轨电车',1,false]]){
  const r=ride(...row);assert.equal(r.notes.length,0);
  const action=r.buttons[0];
  assert.equal(action.textContent,'下一站下车');
  action.press();assert.equal(action.textContent,'取消下车');
  action.press();assert.equal(action.textContent,'下一站下车');
 }
 assert.equal(ride('航空',1,false).buttons.length,0);
});
