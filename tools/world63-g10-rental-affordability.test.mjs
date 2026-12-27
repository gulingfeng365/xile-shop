import assert from 'node:assert/strict';
import test from 'node:test';
import {createRentalAffordabilityView} from '../development/society/world63-c38-rental-affordability-view.mjs';
import {patchRentalIncomeSource,reportReplacement,societyAnchor} from './world63-g10-rental-affordability-compose.mjs';
import {incomePanelReference} from './fixtures/g10-r760-income-panel-reference.mjs';

const model=createRentalAffordabilityView(),groups=['低收入','中低收入','中等收入','中高收入','高收入','极高收入'],q={area:'all'};
function source(query=q){
 const a={groups:[.4,.7,1,1.4,2,3].map((r,i)=>{const income=528*r,one=Math.floor(income*.3),two=Math.floor(income*1.5*.3),rentBudgetTotal=2*(one+two);return {name:groups[i],people:6,households:4,singleHouseholds:2,multiHouseholds:2,rentBudgetTotal,populationShare:1/6,meanHousehold:2.5*income/2,meanAffordableRent:rentBudgetTotal/4}}),
  people:36,households:24,singleHouseholds:12,multiHouseholds:12,meanEquivalent:528,meanHousehold:600,meanPerCapita:400,actualIncomeCoverage:null,actualEmployment:null,actualUnemployment:null,actualWealth:null,writes:0};
 a.rentBudgetTotal=a.groups.reduce((n,g)=>n+g.rentBudgetTotal,0);
 return {ok:true,domain:'world63-c38-initial-income-v1',query,model:true,initialSnapshot:true,currency:'联邦币',coverage:{population:25000000,households:13227834,formalIncome:null,actualEmployment:null,actualUnemployment:null,wealth:null},nationalCalibration:{gini:.249,s80s20:3.63,median:528,poverty:.1},reference:{median:528,monthShifts:44,currency:'联邦币'},aggregate:a,writes:0,productionLedgerChanged:false};
}
test('verified payload only, clear model ranges, no implied actual tenancy, price or payment',()=>{
 const p=source(),r=model.project(p,q);assert.ok(r.ok);assert.equal(r.scenario,null);assert.equal(r.groups.length,6);assert.equal(r.modelHouseholds,24);assert.equal(r.actualTenure,null);assert.equal(r.actualRentalSupply,null);assert.equal(r.authorizesPay,false);assert.equal(r.writes,0);
 assert.deepEqual(r.groups.map(x=>x.modelRangesByHouseholdSize.length),Array(6).fill(4));assert.equal(r.groups[5].modelRangesByHouseholdSize[0].maximum,null);
 const scenario={monthlyRent:200,renterShareBps:[0,2500,5000,7500,10000,10000]},next=model.project(p,q,scenario);
 assert.ok(next.ok);assert.equal(next.scenario.modeledRenterHouseholds,14);assert.equal(next.scenario.notACommitment,true);assert.equal(next.scenario.modeledRenterAffordabilityBounds.maximumHouseholds<=14,true);
 for(const mutate of [x=>x.query={city:1,area:'all'},x=>x.aggregate.groups[1].name='unknown',x=>x.aggregate.households++,x=>x.aggregate.groups[0].rentBudgetTotal++,x=>x.coverage.formalIncome=100,x=>x.currency='other',x=>x.reference.median=999,x=>x.productionLedgerChanged=true]){const bad=source();mutate(bad);assert.equal(model.project(bad,q).ok,false);}
 for(const v of ['','-1','100.01','1e2','2.333','01'])assert.equal(model.parsePercentage(v),null);
 for(const [v,e] of [['0',0],['0.25',25],['37.5',3750],['100.00',10000]])assert.equal(model.parsePercentage(v),e);
 assert.equal(model.project(p,q,{monthlyRent:0,renterShareBps:[0,0,0,0,0,0]}).ok,false);
 assert.equal(model.project(p,q,{monthlyRent:20,renterShareBps:[0,0,0,0,0]}).ok,false);
});

class Node{
 constructor(doc,tag){this.ownerDocument=doc;this.tag=tag;this.children=[];this.parentNode=null;this.dataset={};this.style={};this.attributes={};this.handlers={};this._text='';this._value='';this.open=false;this.disabled=false;this.root=false}
 get isConnected(){return this.root||!!this.parentNode?.isConnected}
 append(n){if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);n.parentNode=this;this.children.push(n);if(this.tag==='select'&&this.children.length===1)this._value=n.value}
 replaceChildren(){for(const x of this.children)x.parentNode=null;this.children=[];this._text=''}
 set textContent(v){this._text=String(v);for(const x of this.children)x.parentNode=null;this.children=[]}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join('')}
 get text(){return this.textContent}
 set value(v){this._value=String(v)}
 get value(){return this.tag==='select'&&this._value===''?(this.options[0]?.value??''):this._value}
 get options(){return this.children.filter(x=>x.tag==='option')}
 get selectedIndex(){return this.options.findIndex(x=>x.value===this.value)}
 setAttribute(k,v){this.attributes[k]=String(v)}
 addEventListener(k,f){(this.handlers[k]??=[]).push(f)}
 emit(k){for(const f of this.handlers[k]??[])f({target:this})}
 all(fn){return (fn(this)?[this]:[]).concat(...this.children.map(x=>x.all(fn)))}
}
const makeDOM=()=>{const doc={createElement(tag){return new Node(doc,tag)}},host=new Node(doc,'main');host.root=true;return {doc,host}};
const tick=()=>new Promise(r=>setImmediate(r));
const field=(panel,name)=>panel.all(x=>x.attributes['aria-label']===name)[0];
const click=panel=>panel.all(x=>x.tag==='button'&&x.textContent==='计算租住情景')[0].emit('click');

test('actual R760 income client function wiring: valid GET once, scenario zero extra requests, stale/denied scope clears',async()=>{
 const fixed=patchRentalIncomeSource(incomePanelReference);assert.ok(fixed.includes(reportReplacement));assert.ok(fixed.includes(societyAnchor));assert.throws(()=>patchRentalIncomeSource(fixed));
 const {doc,host}=makeDOM();const existing=new Function('_incomeDistricts','document',fixed.replace('export function appendFormalInitialIncome','function appendFormalInitialIncome')+'\nreturn appendFormalInitialIncome;')({},doc);
 let requests=[],deny=false,active=true;
 const panel=existing(host,{city:0,cityName:'测试城',endpoint:'/fixture',active:()=>active,fetcher:async(url,opts)=>{
  requests.push({url,opts});const u=new URL(url,'https://fixture.invalid'),query={area:u.searchParams.get('area')};if(u.searchParams.has('city'))query.city=Number(u.searchParams.get('city'));if(u.searchParams.has('district'))query.district=u.searchParams.get('district');
  return {ok:!deny,json:async()=>deny?{error:'denied'}:source(query)};
 }});
 panel.open=true;panel.emit('toggle');await tick();
 let rentPanel=host.all(x=>x.dataset.rentalAffordability==='model-only-v1')[0];assert.ok(rentPanel);assert.equal(requests.length,1);assert.match(rentPanel.textContent,/实际租住供给与租户占比仍未知/);
 rentPanel.open=true;
 click(rentPanel);assert.match(rentPanel.textContent,/请填写有效整数月租/);
 field(rentPanel,'假设月租').value='200';for(const n of groups)field(rentPanel,n+'假设租户比例').value='30';
 click(rentPanel);assert.match(rentPanel.textContent,/假设有租住需求/);assert.equal(requests.length,1);
 field(rentPanel,'低收入假设租户比例').value='101';field(rentPanel,'低收入假设租户比例').emit('input');assert.doesNotMatch(rentPanel.textContent,/假设有租住需求/);click(rentPanel);assert.match(rentPanel.textContent,/请填写有效整数月租/);
 const select=host.all(x=>x.attributes['aria-label']==='收入分组范围')[0];select.value='city';select.emit('change');await tick();assert.equal(requests.length,2);assert.equal(rentPanel.isConnected,false);
 rentPanel=host.all(x=>x.dataset.rentalAffordability==='model-only-v1')[0];assert.ok(rentPanel);assert.equal(field(rentPanel,'假设月租').value,'');
 deny=true;select.value='national';select.emit('change');await tick();assert.equal(requests.length,3);assert.equal(host.all(x=>x.dataset.rentalAffordability).length,0);assert.match(host.textContent,/资料暂不可核实/);
 assert.ok(requests.every(x=>!x.opts.method&&x.opts.credentials==='same-origin'&&x.opts.cache==='no-store'));
 panel.open=false;panel.emit('toggle');active=false;assert.equal(host.all(x=>x.dataset.rentalAffordability).length,0);
});
