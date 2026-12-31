import test from 'node:test';
import assert from 'node:assert/strict';
import {compareCommercial} from './storefront-compare.mjs';
import {mountCommercialCompare} from './storefront-compare-panel.mjs';
import {pin,rows} from '../../site/city2d-rebuild-place-centre-data.js';
const [,district,x,y,,stats]=rows[0],day=86400000;
const scope={pin,district,worldVersion:37,elapsedMs:500};
const a={id:'A',revision:'r',unitId:'U1',rightId:'synthetic-right',buildingId:'S1',district,city:0,
 use:'commercial',canLet:true,occupancy:'vacant',existingOperator:null,tenant:null,currency:'联邦币',
 rent:30,deposit:150,periodMs:day,startsAt:0,endsAt:700,letM2:50};
const b={...a,id:'B',unitId:'U2',buildingId:'S2',rent:150,deposit:100,periodMs:7*day,letM2:40};
const locate=(d,id)=>d===district?{kind:'building',use:'retail',district:d,id,door:{id,point:[x,y]},usableM2:100}:null;
const run=(patch={},filter={},sort='rent-rate',s=scope)=>compareCommercial({scope:s,locate,filter,sort,
 page:{...s,fromStart:true,complete:true,cursor:null,listings:[a,b],...patch}});
test('different rent periods use exact rational order, with no false initial charges',()=>{
 const v=run();
 assert.deepEqual(v.rows.map(r=>[r.id,r.normalizedRent30]),[['B','642.86'],['A','900.00']]);
 assert.deepEqual(v.minimum,{offerIds:['B'],normalizedRent30:'642.86'});
 assert.equal(v.rows[0].initialPayment,null);assert.equal(v.authorizesWrite,false);
 assert.deepEqual(run({}, {maxRent30:642}).rows,[]);
 assert.deepEqual(run({}, {maxRent30:643}).rows.map(r=>r.id),['B']);
 const tie=run({listings:[a,{...b,rent:210}]});assert.deepEqual(tie.minimum.offerIds,['A','B']);
});
test('manual order and independent hard filters do not hide eligible alternatives',()=>{
 assert.deepEqual(run({}, {}, 'self').rows.map(r=>r.id),['A','B']);
 assert.deepEqual(run({}, {}, 'area').rows.map(r=>r.id),['A','B']);
 assert.deepEqual(run({}, {maxDeposit:100}).rows.map(r=>r.id),['B']);
 assert.deepEqual(run({}, {minArea:45}, 'area').rows.map(r=>r.id),['A']);
 assert.equal(run({}, {minArea:-1}).ok,false);
});
test('incomplete, ambiguous, stale or unverified records cannot imply a minimum',()=>{
 assert.equal(run({cursor:'page2'}).minimum,null);
 assert.equal(run({fromStart:false}).minimum,null);
 assert.equal(run({complete:false}).minimum,null);
 assert.equal(run({listings:[a,{...b,occupancy:'unknown'}]}).minimum,null);
 assert.deepEqual(run({listings:[a,{...a,id:'A-copy'}]}).rows,[]);
 assert.equal(run({worldVersion:36}).ok,false);
 assert.equal(run({pin:{...pin,revision:'other'}}).ok,false);
});
test('actual source map context, not synthetic demand or official operating income',()=>{
 const r=run().rows[0];
 assert.equal(r.businessArea.plannedWorkstations,stats.workstations);assert.equal(r.businessArea.mappedRetailBuildings,stats.retail);
 for(const k of ['footfall','operatingIncome','actualStaff'])assert.equal(r[k],null);
 const different={...scope,pin:{...pin,revision:'next-map'}};
 assert.equal(run({}, {}, 'rent-rate',different).rows[0].businessArea,null);
 assert.equal(r.rightId,undefined);
});
class N{
 constructor(tag){this.tag=tag;this.children=[];this.value='';this.actions={};this.ownerDocument={createElement:t=>new N(t)}}
 append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}
 setAttribute(k,v){this[k]=v}addEventListener(k,fn){this.actions[k]=fn}
 find(tag){return [...(this.tag===tag?[this]:[]),...this.children.flatMap(x=>x.find(tag))]}
}
test('user can choose a nonrecommended alternative; identity change blocks stale selection',async()=>{
 let scope='S';const root=new N('root'),chosen=[];
 const v=mountCommercialCompare(root,{read:({filter,sort})=>run({},filter,sort),roleScope:()=>scope,choose:r=>chosen.push(r)});
 await v.ready;assert.equal(root.find('h4')[0].textContent,b.unitId);
 assert.equal(chosen.length,0);await root.find('button')[2].actions.click();
 assert.deepEqual(chosen,[{listingId:a.id,unitId:a.unitId,revision:a.revision}]);
 const sel=root.find('select')[0];sel.value='self';await v.refresh();
 assert.equal(root.find('h4')[0].textContent,a.unitId);
 root.find('input')[1].value='45';await v.refresh();
 assert.match(root.find('p')[0].textContent,/符合筛选条件的最低参考租金 900.00/);
 const old=root.find('button')[1];scope='new';await old.actions.click();scope='S';await old.actions.click();
 assert.equal(chosen.length,1);assert.equal(root.children.length,0);
 v.dispose();assert.equal(root.children.length,0);
});
test('overallocated building is withheld before filtering, other buildings remain visible without a minimum',()=>{
 const v=run({listings:[a,b,{...a,id:'C',unitId:'U3',letM2:51,deposit:200}]},{maxDeposit:150});
 assert.deepEqual(v.rows.map(r=>r.id),['B']);
 assert.equal(v.minimum,null);assert.equal(v.complete,false);assert.equal(v.unverifiedCount,2);
});
