import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {outdoorFarmAdmissionText} from '../../site/city2d-farm-visual.js';

const site='plot-ginkgo-1440',plot={startedAt:100,readyAt:200};
const trial=(extra={})=>({plot:null,plotSite:null,seed:0,...extra});
const official=(extra={})=>({source:'official-farm-read',status:'empty',site:null,plot:null,worldMs:200,paused:false,...extra});
test('official farm distinguishes absence of a seed entitlement from absence of stock or maturity',()=>{
 const render=(sample)=>outdoorFarmAdmissionText({official:sample,site});
 const empty=render(official({seed:0}));
 assert.match(empty,/尚未接通正式小麦种源，无法判定你的可播库存/);
 assert.doesNotMatch(empty,/库存不足/);
 const record={status:'recorded',site,plot};
 assert.match(render(official({...record,worldMs:199})),/正在生长，尚未成熟/);
 assert.match(render(official({...record,worldMs:200})),/已成熟.*暂不开放播种或收获/);
 assert.match(render(official({...record,worldMs:200,site:'indoor'})),/另一处示范田/);
 assert.match(render(official({...record,plot:null})),/暂不能确认本田作物状态/);
});
test('isolated farm copy distinguishes real trial stock and cannot-act states',()=>{
 const render=(state,worldMs=150,paused=false)=>outdoorFarmAdmissionText({trial:state,site,worldMs,paused});
 assert.match(render(trial()),/示范库存不足/);
 assert.match(render(trial({seed:2})),/有可播的小麦 2 份/);
 assert.match(render(trial({seed:undefined})),/无法核对可播小麦库存/);
 assert.match(render(trial({plot,plotSite:'indoor',seed:5})),/本田暂不能播种/);
 assert.match(render(trial({plot,plotSite:site}),199),/尚未成熟，暂不能采收/);
 const paused=render(trial({plot,plotSite:site}),200,true);
 assert.match(paused,/世界时钟已暂停/);
 assert.doesNotMatch(paused,/可以采收/);
});
test('the actual official dialog only offers the return button and never posts an action',async()=>{
 const source=readFileSync(new URL('../../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf('async function outdoorFarmDialog(){'),end=source.indexOf('\nfunction ',start);
 assert.ok(start>=0&&end>start);
 const buttonNames=[],text={};
 const els={title:{},visit:{removeAttribute(){}},body:text,rides:{replaceChildren(){}}};
 const context={outdoorFarmNearby:()=>true,paused:()=>false,path:[],stop(){},clearInput(){},society:{
  refreshResidents:async()=>null,tradeSnapshot:()=>null,officialFarm:()=>official(),
  compete:()=>assert.fail('official farm handlers are read-only')
 },outdoorFarmTrial:{id:site,name:'fixture'},$:key=>els[key],button:(label)=>buttonNames.push(label),
 modal:{showModal(){}},outdoorFarmAdmissionText};
 await new Function('context','const {'+Object.keys(context).join(',')+'}=context;'+
  source.slice(start,end)+'\nreturn outdoorFarmDialog()')(context);
 assert.deepEqual(buttonNames,['返回田边']);
 assert.match(els.title.textContent,/只读/);
 assert.match(text.textContent,/未接通正式小麦种源/);
});
