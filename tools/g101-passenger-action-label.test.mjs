import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {connections} from '../site/city2d-hubs.js';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const start=source.indexOf('function syncG101PassengerAction(action){');
const end=source.indexOf('function refresh(){',start);
const label=source.slice(start,end);
const run=new Function('f',`
 const {leg,inside=false,enabled=true,track=true,official=true}=f,passage={leg},world63OwnerPlay=official,
  trainRide=track?{}:null, canvas={dataset:inside?{cabin:'高铁'}:{}},path=[],near=()=>'service';
 const exterior=()=>!!trainRide&&!canvas.dataset.cabin;
 let changes=0;const action={_label:'自由行动',get disabled(){return !enabled},set disabled(x){throw Error('label may not set availability')},set textContent(s){this._label=s;changes++}};
 `+label+`
 syncG101PassengerAction(action);return [action._label,changes];
`);
test('same native action is labeled 回车厢 only for the outside follow of an existing real G101 leg',()=>{
 const line=connections.find(l=>l.mode==='高铁'&&l.name==='G101');
 assert.deepEqual(line.path,['喜乐西站','云埠东站']);
 for(const [from,to] of [line.path,line.path.slice().reverse()]){
  const leg={line,from,to};
  assert.deepEqual(run({leg}),['回车厢',1]);
  assert.deepEqual(run({leg,inside:true}),['自由行动',1]);
  assert.deepEqual(run({leg,track:false}),['自由行动',0]);
  assert.deepEqual(run({leg,enabled:false}),['自由行动',0]);
  assert.deepEqual(run({leg,official:false}),['自由行动',0]);
  assert.deepEqual(run({leg:{...leg,line:{...line,name:'K102',mode:'普通铁路'}}}),['自由行动',0]);
 }
 assert.ok(source.includes("if(exterior()){passage.view(true);return}"),'same original command, no new passenger action');
 assert.ok(source.includes("if(firstRailFrame)syncG101PassengerAction($('action'))"),'wait for the actual track callback');
});
