import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const jobs=readFileSync(new URL('../site/city2d-jobs.js',import.meta.url),'utf8');
const cards=source.slice(source.indexOf(' function selectOfficial'),source.indexOf(' async function select(item)'));
const tools=jobs.slice(jobs.indexOf('export const cabinetTools'),jobs.indexOf('export const loanItemName')).replaceAll('export ','');
function setup(){
 const log=[],status={},picker={value:'1'},data={me:{},paused:false,firms:Array.from({length:24},()=>({open:true}))};
 const env={state:()=>data,byId:()=>status,key:'',notebookKey:'book',localEnabled:true,
 notice:s=>status.text=s,free:()=>true,items:[['bouquet','花束']],towns:['甲','乙'],
 publicKit:{querySelector:()=>picker},atCounter:()=>false,officialIdentity:()=>1,
 industries:data.firms.map(()=>({place:'单位'})),counters:data.firms.map(()=>['柜']),
 make:(s,t,label)=>s.go={label},sheet:{close:()=>log.push('close')},travel:(...a)=>log.push(a),
 visitCounter:()=>log.push('visit'),renderMapBag:()=>log.push('render'),
 equipment:{querySelector:()=>({onclick:()=>log.push('ticket')})},loanItemName:()=> '相机'};
 const select=()=>Function(...Object.keys(env),tools+cards+';return selectOfficial')(...Object.values(env));
 return {env,status,log,data,picker,click:id=>select()(id)}
}
for(const [key,i] of [['camera',11],['lantern',0],['flute',5]])test(key+' requires explicit navigation',()=>{
 const a=setup();a.click(key);assert.deepEqual(a.log,[]);a.status.go.onclick();assert.deepEqual(a.log,['close',[1,i]]);
});
for(const mode of ['paused','sealed','changed','city','scope'])test('reject '+mode,()=>{
 const a=setup();let scope=1;a.env.officialIdentity=()=>scope;a.click('flute');
 if(mode==='paused')a.data.paused=true;
 if(mode==='sealed')a.data.firms[17].sealed=true;
 if(mode==='changed')a.data.me.carried={firm:1};
 if(mode==='city')a.picker.value='0';
 if(mode==='scope')scope++;
 a.status.go.onclick();assert.deepEqual(a.log,[]);
});
test('empty and unavailable',()=>{const a=setup();a.click('');assert.match(a.status.text,/空手/);a.click('bouquet');assert.match(a.status.text,/未开放/);assert.deepEqual(a.log,[])});
test('at correct counter',()=>{const a=setup();a.env.atCounter=f=>f===23;a.click('camera');a.status.go.onclick();assert.deepEqual(a.log,['close','visit'])});
test('pack and take through existing ticket action only',()=>{const a=setup();a.data.me.carried={firm:23,tool:'camera',packed:true};a.click('camera');a.data.me.carried.packed=false;a.click('');assert.deepEqual(a.log,['render','ticket','render','ticket'])});
test('occupied hands',()=>{const a=setup();a.env.free=()=>false;a.data.me.carried={firm:23,tool:'camera',packed:true};a.click('camera');assert.deepEqual(a.log,[])});
