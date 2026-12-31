// Actual R816 client panel source and current public planning model, isolated DOM/GET fixture.
import assert from 'node:assert/strict';import test from 'node:test';import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {composeUtilityPanel,oldPublicServicePanelSHA256} from './compose-utility.mjs';import {buildUtilityPlanningRows} from './tools/world63-utility-planning-summary.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const old=readFileSync('public-service-old.mjs','utf8');assert.equal(sha(old),oldPublicServicePanelSHA256);
const change=await composeUtilityPanel(old,sha);assert.equal(change.inverse(change.source),old);writeFileSync('public-service-next.mjs',change.source);
const {publicUtilityPlanningForSummary,mountPublicServicePanel}=await import('./public-service-next.mjs');
const rows=buildUtilityPlanningRows();
const fixture=(row,patch={})=>({definition:'formal-public-service-read-v1',readOnly:true,city:row.city,cityName:row.cityName,worldVersion:6510,writes:0,authorizesEmployment:false,authorizesPay:false,authorizesDispatch:false,population:{baselineDistricts:row.baselineDistricts,baselinePopulation:row.baselinePopulation,admittedWithinCity:12},municipal:{actualPendingPlayerCaseRecords:3,verifiedAtWorkstation:1,actualNpcOnDuty:null,facility:{physicalStaffWorkstations:4,explicitStaffCapacity:5}},education:{facilities:[],actualExistingSchoolingRecords:{playerSelf:2,playerChild:1},actualUniqueStudentPeople:null,actualGeneratedEnrollment:null},...patch});
class E{
 constructor(tag,d){this.tag=tag;this.ownerDocument=d;this.children=[];this._text='';this.dataset={};this.style={};this.open=false;this.isConnected=true;this.value='';this.attributes={};}
 append(...x){this.children.push(...x);}
 replaceChildren(...x){this._text='';this.children=[...x];}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(e=>e.textContent).join('\n');}
 setAttribute(k,v){this.attributes[k]=v;}
}
const doc={createElement:t=>new E(t,doc)};
const flush=()=>new Promise(r=>setTimeout(r,0));
const names=rows.map(r=>r.cityName),oldImports=await import('./public-service-old.mjs');
test('all 63 city planning numbers exactly re-derived; mismatches, unsupported authorizations and malformed scope fail closed',()=>{
 assert.equal(rows.length,63);
 for(const r of rows){
  const f=fixture(r);
  assert.deepEqual(publicUtilityPlanningForSummary(f,r.city),r);
  for(const invalid of [{...f,population:{...f.population,baselinePopulation:r.baselinePopulation+1}},{...f,population:{...f.population,baselineDistricts:r.baselineDistricts-1}},{...f,cityName:'错误城市'},{...f,city:(r.city+1)%63},{...f,authorizesPay:true},{...f,authorizesEmployment:true},{...f,authorizesDispatch:true},{...f,writes:1},{...f,readOnly:false},null])assert.equal(publicUtilityPlanningForSummary(invalid,r.city),null);
 }
 assert.equal(publicUtilityPlanningForSummary(fixture(rows[0]),63),null);
});
test('actual panel GET only, city-switch rejects stale response, model values and actual unknown separated',async()=>{
 const requests=[],pending=[];
 const fetcher=(url,options)=>{requests.push({url,options});return new Promise(r=>pending.push(r))};
 const host=doc.createElement('div'),{detail}=mountPublicServicePanel(host,{city:0,cityNames:names,fetcher});
 detail.open=true;detail.ontoggle();assert.equal(requests.length,1);
 // New city selected before prior response: old city must never appear.
 const select=detail.children[1];select.value='1';select.onchange();assert.equal(requests.length,2);
 pending[0]({ok:true,json:async()=>({publicServices:fixture(rows[0])})});await flush();assert.ok(!detail.textContent.includes('规划日需水（升）：495,000,000'));
 pending[1]({ok:true,json:async()=>({publicServices:fixture(rows[1])})});await flush();
 const city1=detail.textContent;
 assert.ok(city1.includes(rows[1].cityName+' · 正式世界版本 6510'));
 assert.ok(city1.includes('待审核正式玩家办件记录：3'));
 assert.ok(city1.includes('本城正式准入生成身份：12'));
 assert.ok(city1.includes('规划日需水（升）：'+rows[1].waterLDay.toLocaleString('zh-CN')));
 assert.ok(city1.includes('规划日需电（千瓦时）：'+rows[1].powerKWhDay.toLocaleString('zh-CN')));
 assert.ok(city1.includes('规划日垃圾清运需求（千克）：'+rows[1].wasteKgDay.toLocaleString('zh-CN')));
 assert.ok(city1.includes('交通用地代理')&&city1.includes('规划消防待命班组目标'));
 assert.ok(city1.includes('不是实测用量或已运营产能')&&city1.includes('未知不等于零'));
 assert.ok(city1.includes('教育学籍记录及校园场所')&&city1.includes('玩家本人学籍记录：2'));
 assert.ok(!city1.includes('规划日需水（升）：495,000,000'));
 // A valid formal packet with a different planning boundary still keeps original official metrics,
 // but must not present any numerical utilities.
 detail.ontoggle();const row1=rows[1];pending[2]({ok:true,json:async()=>({publicServices:fixture(row1,{population:{baselineDistricts:row1.baselineDistricts,baselinePopulation:row1.baselinePopulation+1,admittedWithinCity:12}})})});await flush();
 assert.ok(detail.textContent.includes('规划需求暂未知'));
 assert.ok(detail.textContent.includes('待审核正式玩家办件记录：3'));
 assert.ok(!detail.textContent.includes('规划日需水（升）'));
 // Close during fetch and later response: no replacement of already visible content.
 select.value='2';select.onchange();detail.open=false;detail.ontoggle();pending[3]({ok:true,json:async()=>({publicServices:fixture(rows[2])})});await flush();
 assert.ok(!detail.textContent.includes(rows[2].cityName+' · 正式世界版本'));
 for(const [i,q]of requests.entries()){
  const url=new URL(q.url,'https://fixture.invalid');
  assert.equal(url.pathname,'/api/world/world63/society');assert.equal(url.searchParams.get('feed'),'occupation-public-services');
  assert.equal(q.options.method,'GET');assert.equal(q.options.credentials,'same-origin');assert.equal(q.options.cache,'no-store');assert.equal(q.options.body,undefined);
 }
 assert.equal(requests.length,4);
 const oldHost=doc.createElement('div');const oldPanel=oldImports.mountPublicServicePanel(oldHost,{city:1,cityNames:names,fetcher:async()=>({ok:true,json:async()=>({publicServices:fixture(rows[1])})})});oldPanel.detail.open=true;oldPanel.detail.ontoggle();await flush();
 assert.ok(oldPanel.detail.textContent.includes('教育学籍记录及校园场所'));assert.ok(!oldPanel.detail.textContent.includes('规划日需水（升）'));
});
console.log('candidate panel SHA256 '+change.sha);
