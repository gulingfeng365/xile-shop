import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {readExistingPromotionEvidence,promotionEvidenceLabel,promotionOverviewVerified,promotionUnknown} from './compose-world63-g10-existing-promotion-readout.mjs';
const fixture=JSON.parse(readFileSync(new URL('./fixtures/r850-g10-promotion-owner.json',import.meta.url),'utf8'));
const scope='a'.repeat(64),version=51;
const firms=()=>Array.from({length:12},(_,i)=>({sector:i,city:0,reputation:50,staff:[],open:true,hiring:true,sealed:false}));
const snapshot=({xp={7:2},training={7:1},firm=7,reputation=50,preview=false}={})=>{const ff=firms();ff[7].reputation=reputation;return {preview,paused:false,trafficClock:{paused:false},visualReturnScope:scope,worldVersion:version,firms:ff,me:{cid:'fixture-self',generation:1,firm,role:0,xp,training,certificates:{}}}};
const roleJob={requires:6,title:'主管',pay:24,duty:'经营'};
const ownerGate=new Function('c','n','f','y','g','Y',fixture.ownerGate+';return true');
const check=(ok,message)=>{if(!ok)throw Error(message)};
test('read-only three promotion conditions match exact packed R850 apply gate for valid owner fields',()=>{
 let cases=0;
 for(const firm of [null,4,7])for(const xp of [0,2,5,6,9])for(const training of [0,1,2])for(const reputation of [0,49,50,80]){
  const s=snapshot({firm,xp:{7:xp},training:{7:training},reputation}),e=readExistingPromotionEvidence(s,7,3,roleJob);
  let accepted=false;try{accepted=ownerGate(s.me,{firm:7},s.firms[7],roleJob,s.me.xp[s.me.firm]||0,check)}catch{}
  assert.equal(e.meetsThree,accepted);
  assert.equal(e.shortfall,Math.max(0,6-xp-training));cases++;
 }
 assert.equal(cases,180);
});
test('owner default is not fictitious training; absent malformed and foreign-role data remain unknown',()=>{
 const s=snapshot({xp:{},training:undefined});delete s.me.training;
 const e=readExistingPromotionEvidence(s,7,3,roleJob);assert.equal(e.xp,0);assert.equal(e.training,0);assert.equal(e.trainingRecorded,false);
 assert.match(promotionEvidenceLabel(e,version),/无对应登记/);
 for(const mutate of [x=>delete x.me.xp,x=>{x.me.xp=[]},x=>{x.me.xp[7]='6'},x=>{x.me.xp[7]=-1},x=>{x.me.training=null},x=>delete x.firms[7].reputation,x=>delete x.me.firm]){const v=snapshot();mutate(v);assert.equal(readExistingPromotionEvidence(v,7,3,roleJob),null)}
 assert.equal(readExistingPromotionEvidence(s,7,3,{requires:0}),null);
 assert.match(promotionEvidenceLabel(null,version),/待核实/);
});
function makeUi({data=snapshot(),verified=true}={}){
 const listeners={document:{},window:{},dialog:{}},nodes=[],requests=[];
 const events=where=>({addEventListener:(name,fn)=>listeners[where][name]=fn});
 const el=(parent,tag,text='')=>{const n={parent,tag,textContent:text,dataset:{},isConnected:true,disabled:false};nodes.push(n);return n};
 const body={querySelector:()=>null,querySelectorAll:selector=>nodes.filter(n=>selector.includes('data-g10-appointment-proof')?Object.hasOwn(n.dataset,'g10AppointmentProof'):selector.includes('data-g10-appointment-refresh')?Object.hasOwn(n.dataset,'g10AppointmentRefresh'):false)};
 const c={data,world63OwnerPlay:true,world63ReadOnly:false,visualReturnScope:scope,sceneWakeEpoch:1,trafficFocusEpoch:1,sessionRejected:false,
  city:0,sector:7,firm:7,tab:1,busy:false,pending:null,visualReturnPending:false,sceneWakePending:false,sceneAsleep:false,syncAfterError:false,
  roleGeneration:x=>x?.me?.generation,overviewCrew:()=>'0,0',sceneClock:{ready:()=>true},
  lastVerifiedOverview:verified?{snapshot:data,scope,cid:data.me.cid,generation:data.me.generation,city:0,crew:'0,0',scene:1,traffic:1,at:0}:null,
  body,dialog:{open:true,...events('dialog')},document:{hidden:false,...events('document')},window:events('window'),
  s:{jobs:[{requires:0},{requires:6}]},f:data.firms[7],me:data.me,work:null,r:{},el,
  jobAt:(f,i)=>i===0?{title:'操作岗',requires:0,pay:12,duty:'生产'}:roleJob,
  requirements:()=>({pass:0,threshold:0}),card:(name,details)=>el(body,'article',name+' '+details),
  button:(p,label,fn,disabled=false)=>Object.assign(el(p,'button',label),{fn,disabled}),action(){},publicCandidate:()=>null,show(){},notice:{},
  sync:(...args)=>{requests.push(args);return Promise.resolve({ok:true})},updateIndustryControls:null,
  drafting:null,draftingScope:null,workforceCapacityReadState:{clear(){}},clearListing(){},municipalDutySnapshot:null,journal:null,officialShelf:null
 };
 vm.createContext(c);vm.runInContext(fixture.snippets.role+'\n'+fixture.snippets.support+'\n'+fixture.snippets.reset+'\n'+fixture.snippets.recruitment+'\nObject.assign(globalThis,{resetPersonalView,g10ClearPromotionReadouts})',c);
 const proof=()=>nodes.find(n=>Object.hasOwn(n.dataset,'g10AppointmentProof'));
 const refresh=()=>nodes.find(n=>Object.hasOwn(n.dataset,'g10AppointmentRefresh'));
 return {c,nodes,listeners,requests,proof,refresh};
}
test('actual composed recruitment row gives current own shortfall plus employer reputation and same-firm rules; refresh issues GET only',async()=>{
 const t=makeUi();assert.match(t.proof().textContent,/本单位履历 2 班/);assert.match(t.proof().textContent,/原实训计入 1/);assert.match(t.proof().textContent,/尚差 3/);assert.match(t.proof().textContent,/信誉 50/);
 assert.equal(t.nodes.filter(n=>Object.hasOwn(n.dataset,'g10AppointmentProof')).length,1);assert.equal(t.requests.length,0);
 await t.refresh().fn();assert.deepEqual(t.requests,[[]]);
 const other=makeUi({data:snapshot({firm:4,xp:{7:10},training:{7:1}})});assert.match(other.proof().textContent,/当前任职单位不同/);assert.match(other.proof().textContent,/尚未全部满足/);
 const noRep=makeUi({data:snapshot({xp:{7:9},reputation:49})});assert.match(noRep.proof().textContent,/信誉 49/);assert.match(noRep.proof().textContent,/不足/);
 const ready=makeUi({data:snapshot({xp:{7:9}})});assert.match(ready.proof().textContent,/三项原任命条件已满足/);assert.match(ready.proof().textContent,/不新增资格或工资/);
});
test('actual hook clears current personal figures on old snapshot, identity or scope change, hide/close/pagehide and reset',()=>{
 for(const change of [
  t=>{t.c.data={...t.c.data};t.c.updateIndustryControls()},
  t=>{t.c.data.me.generation=2;t.c.updateIndustryControls()},
  t=>{t.c.visualReturnScope='b'.repeat(64);t.c.updateIndustryControls()},
  t=>{t.c.busy=true;t.c.updateIndustryControls()},
  t=>{t.c.pending={key:'unresolved'};t.c.updateIndustryControls()},
  t=>{t.c.sessionRejected=true;t.c.updateIndustryControls()},
  t=>{t.c.document.hidden=true;t.listeners.document.visibilitychange()},
  t=>t.listeners.window.pagehide(),
  t=>t.listeners.dialog.close(),
  t=>t.listeners.window['xile-npc-communication-scope'](),
  t=>t.c.resetPersonalView()
 ]){const t=makeUi();assert.match(t.proof().textContent,/履历 2 班/);change(t);assert.equal(t.proof().textContent,promotionUnknown);assert.doesNotMatch(t.proof().textContent,/履历 2 班/)}
 const t=makeUi({verified:false});assert.equal(t.proof().textContent,promotionUnknown);assert.equal(t.requests.length,0);
 const p=makeUi({data:snapshot({preview:true})});assert.equal(p.proof().textContent,promotionUnknown);
});
test('current verified GET can refresh read-only evidence; stale or hidden refresh cannot send an action',async()=>{
 const t=makeUi({verified:false});const old=t.c.lastVerifiedOverview;assert.equal(old,null);await t.refresh().fn();assert.deepEqual(t.requests,[[]]);
 t.c.lastVerifiedOverview={snapshot:t.c.data,scope,cid:t.c.data.me.cid,generation:t.c.data.me.generation,city:0,crew:'0,0',scene:1,traffic:1};t.c.updateIndustryControls();assert.match(t.proof().textContent,/尚差 3/);
 t.c.data.me.generation=2;t.c.updateIndustryControls();await t.refresh().fn();assert.deepEqual(t.requests,[[]]);assert.equal(t.refresh().disabled,true);
});
