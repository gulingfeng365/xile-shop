import test from 'node:test';
import assert from 'node:assert/strict';
import {outdoorFarmView as view} from '../site/city2d-farm-visual.js';
import {outdoorFarmTrial as bed,indoorFarmTrialId} from '../site/city2d-farm-sites.js';
import {national} from '../site/city2d-grid.js';
import {fieldTrial,projectFarmTrial,farmTrialConfig as cfg} from '../development/society/farm-trial.mjs';

const plot={startedAt:0,readyAt:cfg.cropMs};
const sample=(now,extra={})=>({now,paused:false,preview:true,farmTrial:{plot,plotSite:bed.id,outdoor:bed,growMs:cfg.cropMs,...extra}});
test('clock boundaries and stale display never grant early harvest',()=>{
 assert.match(view(sample(0)).message,/12 分 0 秒/);
 assert.match(view(sample(240000)).message,/正在生长/);
 assert.match(view(sample(719999)).message,/0 分 1 秒/);
 assert.equal(view(sample(719999)).command,null);
 assert.equal(view(sample(720000)).command.plotStartedAt,0);
 assert.equal(view({...sample(720000),paused:true}).command,null);
});
test('wrong bed, malformed snapshot and missing seed',()=>{
 assert.match(view(sample(720000,{plotSite:indoorFarmTrialId})).message,/一楼/);
 for(const input of [null,sample(-1),sample(720000,{plotSite:'other'}),sample(720000,{growMs:1}),
  sample(0,{plot:null,plotSite:null,seed:0}),sample(0,{plot:null,plotSite:null,seed:-1})])
  assert.equal(view(input).command,null);
});
test('isolated planting, refresh, location and duplicate harvest',{skip:!national},()=>{
 const p={bag:{10:1}},s={now:10,people:{demo:p}};
 const current=()=>view(JSON.parse(JSON.stringify({now:s.now,paused:false,farmTrial:projectFarmTrial(s,'demo')})));
 const act=(cmd,spot=bed)=>fieldTrial(s,p,cmd,spot,(ok,msg)=>{if(!ok)throw Error(msg)});
 const sow=current().command;
 assert.throws(()=>act(sow,{...bed,vehicle:1}));
 act(sow);assert.equal(p.bag[10],0);
 assert.throws(()=>act(sow));
 s.now=p.farmTrial.readyAt;
 const first=current().command;
 assert.throws(()=>act(first,{...bed,x:bed.minX-1}));
 act(first);assert.throws(()=>act(first));assert.equal(p.bag[10],2);
 act(current().command);s.now=p.farmTrial.readyAt;
 const next=current().command;
 assert.notEqual(first.plotStartedAt,next.plotStartedAt);
 assert.throws(()=>act(first),/已更新/);
 assert.throws(()=>act({...next,plotStartedAt:undefined}),/已更新/);
 assert.equal(p.bag[10],1);assert.deepEqual(current().command,next);
 act(next);assert.equal(p.bag[10],3);assert.equal(current().command.op,'sow');
});

test('integrated outdoor dialog refreshes and submits only the displayed batch',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const dialog=source.slice(source.indexOf('async function outdoorFarmDialog'),source.indexOf('const workplaceDirectory=',source.indexOf('async function outdoorFarmDialog')));
 const buttons=[],calls=[],opened=[];
 const modal={open:false,showModal(){this.open=true},close(){this.open=false}};
 const elements={title:{},visit:{removeAttribute(){}},body:{},rides:{
  replaceChildren(){buttons.length=0},append(b){buttons.push(b)}
 }};
 let snapshot={...sample(719999),farmAccess:{sandbox:true}},present=true,latest;
 const noop=()=>{};
 const env={outdoorFarmNearby:()=>true,paused:()=>false,path:[],stop:noop,clearInput:noop,
  society:{refreshResidents:async()=>snapshot,tradeSnapshot:()=>latest??snapshot,open:(...args)=>opened.push(args),compete:async cmd=>{calls.push(cmd);return {error:'已更新'}}},
  outdoorFarmTrial:bed,outdoorFarmView:view,modal,online:{refresh:async()=>present},
  $:id=>elements[id],button:(label,click)=>({label,click,isConnected:true})};
 const show=Function(...Object.keys(env),dialog+';return outdoorFarmDialog')(...Object.values(env));
 await show();assert.equal(buttons[0].label,'刷新田地');
 snapshot={...sample(720000),farmAccess:{sandbox:true}};
 await buttons[0].click();
 assert.equal(buttons[0].label,'收获室外小麦');
 await buttons[0].click();
 assert.deepEqual(calls,[view(snapshot).command]);
 assert.equal(buttons[0].disabled,true);assert.equal(buttons[1].disabled,false);
 await buttons[0].click();
 assert.equal(calls.length,1);
 await buttons[1].click();
 present=false;
 await buttons[0].click();
 assert.equal(calls.length,1);
 assert.match(elements.body.textContent,/位置已更新/);
 present=true;
 await buttons[1].click();
 latest=sample(720001);
 await buttons[0].click();
 assert.equal(calls.length,1);
 latest=undefined;
 await buttons[1].click();
 latest=snapshot;snapshot=null;
 await buttons[1].click();
 assert.equal(buttons[0].label,'刷新田地');
 assert.match(elements.body.textContent,/无法核对/);
 latest=undefined;
 snapshot={...sample(720000),farmAccess:{scope:'formal'},preview:false};
 await buttons[0].click();
 assert.deepEqual(opened,[[0,10,undefined,5,undefined,true]]);
 snapshot={...sample(720000,{plot:null,plotSite:null}),farmAccess:{sandbox:true}};
 await show();
 assert.equal(opened.length,2);
 assert.equal(calls.length,1);
});
