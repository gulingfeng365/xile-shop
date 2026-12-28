// #1059 isolated-only regression. Run CITY_NATIONAL=1 node --test tools/world63-farm-legacy-batch-source.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeLegacyFarmSource} from './world63-farm-legacy-batch-source.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const originalTrial=read('development/society/farm-trial.mjs'),originalVisual=read('site/city2d-farm-visual.js'),originalCity=read('site/city2d.js'),originalShell=read('site/open-world.html');
const candidate=composeLegacyFarmSource({trial:originalTrial,visual:originalVisual,city:originalCity,shell:originalShell});
const gridUrl=url(read('site/city2d-grid.js').replace('./city2d-nation-data.js',url(read('site/city2d-nation-data.js'))));
const sitesUrl=url(read('site/city2d-farm-sites.js').replace('./city2d-grid.js',gridUrl));
const trialModule=source=>import(url(source.replace('../../site/city2d-grid.js',gridUrl).replace('../../site/city2d-farm-sites.js',sitesUrl)));
const {outdoorFarmView:view}=await import(url(candidate.visual.replace('./city2d-farm-sites.js',sitesUrl)));
const {outdoorFarmTrial:bed,indoorFarmTrialId}=await import(sitesUrl);
const {national}=await import(gridUrl);
const {fieldTrial,projectFarmTrial,farmTrialConfig:cfg}=await trialModule(candidate.trial);
const {fieldTrial:oldFieldTrial}=await trialModule(originalTrial);
const evidence=JSON.parse(read('tools/fixtures/world63-farm-legacy-batch-r799-proof.json'));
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
 const current=()=>view(JSON.parse(JSON.stringify({now:s.now,paused:false,preview:true,farmTrial:projectFarmTrial(s,'demo')})));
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
 const source=candidate.city;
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

test('the same obsolete displayed batch was accepted before and is rejected after, with indoor unchanged',{skip:!national},()=>{
 const p={bag:{10:1}}, s={now:10};
 const check=(v,m)=>{if(!v)throw Error(m)};
 const sow={op:'sow',site:bed.id};
 fieldTrial(s,p,sow,bed,check);
 const first=p.farmTrial.startedAt;
 s.now=p.farmTrial.readyAt;
 const harvest={op:'harvest',site:bed.id,plotStartedAt:first};
 fieldTrial(s,p,harvest,bed,check);
 fieldTrial(s,p,sow,bed,check);
 s.now=p.farmTrial.readyAt;
 const before=structuredClone(p),old=structuredClone(p);
 oldFieldTrial(s,old,harvest,bed,check);
 assert.equal(old.bag[10],before.bag[10]+2);
 assert.equal(old.farmTrial,undefined);
 assert.throws(()=>fieldTrial(s,p,harvest,bed,check),/已更新/);
 assert.deepEqual(p,before);
 assert.throws(()=>fieldTrial(s,p,{...harvest,plotStartedAt:undefined},bed,check),/已更新/);
 assert.deepEqual(p,before);
 fieldTrial(s,p,{...harvest,plotStartedAt:p.farmTrial.startedAt},bed,check);
 assert.equal(p.bag[10],before.bag[10]+2);
 const indoor={room:cfg.room,x:cfg.x,y:cfg.y};
 fieldTrial(s,p,{op:'sow'},indoor,check);
 s.now=p.farmTrial.readyAt;
 fieldTrial(s,p,{op:'harvest'},indoor,check);
 assert.equal(p.farmTrial,undefined);
});
test('formal/unknown snapshots never expose legacy write commands',()=>{
 assert.equal(view({...sample(720000),preview:false}).command,null);
 const noPreview=sample(720000);delete noPreview.preview;
 assert.equal(view(noPreview).command,null);
 assert.equal(view({...sample(720000),paused:true}).command,null);
 assert.equal(candidate.proof.formalFarmChanged,false);
 assert.equal(candidate.rollback.city,originalCity);
 assert.equal(candidate.rollback.shell,originalShell);
 assert.ok(candidate.city.includes('society.open(0,10,undefined,5,undefined,true)'));
 assert.equal(evidence.proof.legacyGateUnchanged,true);
 assert.equal(evidence.proof.formalFarmChanged,false);
 assert.equal(evidence.proof.before,evidence.proof.inverse);
});
test('actual packed legacy function (exact source slice) enforces same-batch and preserves indoor',()=>{
 const instantiate=source=>Function('Q1','W1','N2','k','on','C3','J8',source+';return An')(
  cfg,bed,indoorFarmTrialId,true,spot=>spot===bed,
  x=>Number.isSafeInteger(x)&&x>=0,lot=>lot?.site??indoorFarmTrialId);
 const old=instantiate(evidence.legacyFunction.old),next=instantiate(evidence.legacyFunction.next);
 const check=(v,m)=>{if(!v)throw Error(m)};
 for(const fn of [old,next]){
  const s={now:10},p={bag:{10:1}};
  fn(s,p,{op:'sow',site:bed.id},bed,check);
  const stale=p.farmTrial.startedAt;
  s.now=p.farmTrial.readyAt;
  fn(s,p,{op:'harvest',site:bed.id,plotStartedAt:stale},bed,check);
  fn(s,p,{op:'sow',site:bed.id},bed,check);s.now=p.farmTrial.readyAt;
  const before=structuredClone(p);
  if(fn===old){fn(s,p,{op:'harvest',site:bed.id,plotStartedAt:stale},bed,check);assert.equal(p.bag[10],before.bag[10]+2)}
  else {assert.throws(()=>fn(s,p,{op:'harvest',site:bed.id,plotStartedAt:stale},bed,check),/已更新/);assert.deepEqual(p,before);
   assert.throws(()=>fn(s,p,{op:'harvest',site:bed.id},bed,check),/已更新/);assert.deepEqual(p,before);
   fn(s,p,{op:'harvest',site:bed.id,plotStartedAt:p.farmTrial.startedAt},bed,check);assert.equal(p.bag[10],before.bag[10]+2)}
  const indoor={room:cfg.room,x:cfg.x,y:cfg.y};
  fn(s,p,{op:'sow'},indoor,check);s.now=p.farmTrial.readyAt;
  fn(s,p,{op:'harvest'},indoor,check);assert.equal(p.farmTrial,undefined);
 }
});
