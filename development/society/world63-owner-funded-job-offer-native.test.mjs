import {test} from 'node:test';
import assert from 'node:assert/strict';
import {processWorld} from './worker.mjs';
import {sandbox,guest} from './preview.mjs';
import {readState} from './storage.mjs';
import {existingWorld63} from './world63-boundary.mjs';
import {shiftMs,jobAt} from '../../site/city2d-jobs.js';
import {mountOwnerFundedJobOffer} from '../../site/city2d-owner-funded-job-offer.js';
import {createOwnerFundedOfferEconomy,ownerFundedEconomyAuthority,ownerFundedOfferFeature} from './world63-owner-funded-offer-economy.mjs';
import {ownerFundedOfferEscrow,ownerFundedOfferAuthority,applyOwnerFundedOffer,readOwnerFundedOfferEvidence} from './world63-owner-funded-job-offer.mjs';
const snap=async e=>(await readState(e.XILE_DB)).state;
const balance=(e,uid)=>e.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(uid).deposit;
const total=async e=>{const s=await snap(e);return s.treasury+s.npcs.reduce((n,p)=>n+p.funds,0)+s.firms.reduce((n,f)=>n+f.cash,0)+Object.values(s.people).reduce((n,p)=>n+(p.work?.escrow||0),0)+ownerFundedOfferEscrow(s,ownerFundedOfferAuthority)+e.db.prepare('SELECT SUM(deposit) n FROM bank_accounts').get().n+(s.reserve??0)};
const go=(e,uid,c)=>processWorld(e,uid,c);
class E{constructor(tag,doc){Object.assign(this,{tag,ownerDocument:doc,children:[],dataset:{},isConnected:true,value:'',label:'',disabled:false});}append(...x){this.children.push(...x)}setAttribute(){}set textContent(x){this.label=x;this.children=[]}get textContent(){return [this.label,...this.children.map(c=>c.textContent)].join(' ')}}
const doc={createElement:tag=>new E(tag,doc)},root=()=>new E('section',doc),deep=(node,tag)=>node.tag===tag?node:node.children.map(x=>deep(x,tag)).find(Boolean);
test('original model / native SQLite CAS: owner funds one job offer, ordinary operations continue, single cancellation restores original firm cash',async()=>{
 const e=sandbox(),db=e.db;let now=3600000;e.WORLD_CLOCK={fetch:()=>Response.json({worldMs:now,rate:50,paused:false})};
 try{
  const a=(await guest(db,2000)).id,b=(await guest(db,2000)).id;
  await go(e,a,null);await go(e,b,{type:'setName',request:'fixture-set-name',name:'乙'}).catch(()=>null);
  // Found through the original legitimate model and receipt, not SQL insertion.
  await go(e,a,{type:'found',request:'fixture-found-a',name:'测试甲店',city:0,sector:6});
  await go(e,b,{type:'found',request:'fixture-found-b',name:'测试乙店',city:0,sector:6});
  let s=await snap(e);const firm=s.firms.findIndex(f=>f.owner===a),other=s.firms.findIndex(f=>f.owner===b);
  assert.ok(firm>=756&&other>=756);assert.equal(s.firms[firm].privateOwner,true);
  e[existingWorld63]=true;
  const command={type:'jobOffer',op:'publish',request:'funded-job-offer-one',firm,role:0,shiftStart:now+shiftMs,quote:jobAt(s.firms[firm],0).pay};
  assert.equal((await go(e,a,null)).firms[firm].ownerFundedJobOfferAvailable,undefined);await assert.rejects(go(e,a,{...command,request:'default-off-offer'}));
  e.WORLD63_OWNER_FUNDED_JOB_OFFER=ownerFundedOfferFeature;
  // Explicit isolated role fixture only; no formal identity or production record.
  db.prepare("UPDATE society_entities SET body=json_set(body,'$.cid','fixture-funded-owner-cid','$.generation',1) WHERE kind='people' AND entity_id=?").run(a);
  e.WORLD63_OWNER_FUNDED_JOB_OFFER_UID=a;e.WORLD63_OWNER_FUNDED_JOB_OFFER_CID='fixture-funded-owner-cid';e.WORLD63_OWNER_FUNDED_JOB_OFFER_GENERATION='1';e.WORLD63_OWNER_FUNDED_JOB_OFFER_FIRM=String(firm);
  const policy=createOwnerFundedOfferEconomy({enabled:true,mode:'original',jobAt},ownerFundedEconomyAuthority);
  const cash=s.firms[firm].cash,bank=balance(e,a),beforeStock=s.firms[firm].stock,totalBefore=await total(e);
  assert.equal(applyOwnerFundedOffer(s,a,command,null).ok,false);
  const noCash=structuredClone(s);noCash.firms[firm].cash=0;
  assert.equal(applyOwnerFundedOffer(noCash,a,command,ownerFundedOfferAuthority,policy).code,'insufficient-firm-cash');assert.equal(noCash.firms[firm].cash,0);assert.equal(noCash.firms[firm].fundedJobOffer,undefined);
  await assert.rejects(go(e,b,command));await assert.rejects(go(e,a,{...command,request:'invalid-role-one',role:99}));
  await assert.rejects(go(e,a,{...command,request:'forged-site-one',siteId:'forged'}));await assert.rejects(go(e,a,{...command,request:'stale-quote-offer',quote:command.quote+1}));
  const [p,q]=await Promise.all([go(e,a,command),go(e,a,command)]);assert.ok(p.replay||q.replay);
  s=await snap(e);const o=s.firms[firm].fundedJobOffer;assert.ok(o);assert.equal(s.firms[firm].cash,cash-o.amount);assert.equal(s.firms[firm].stock,beforeStock);assert.equal(balance(e,a),bank);assert.equal(await total(e),totalBefore);
  assert.equal(o.owner,a);assert.match(o.siteId,/front-/);
  const read=()=>readOwnerFundedOfferEvidence(e.XILE_DB,a,firm,ownerFundedOfferAuthority);
  const beforeRead=db.prepare('SELECT total_changes() n').get().n;
  const ev=await read();assert.equal(ev?.approvedReservedBudget,o.amount);assert.equal(ev.actualVacancy,null);assert.equal(ev.requiresIndependentTargetProof,true);assert.equal(await readOwnerFundedOfferEvidence(e.XILE_DB,b,firm,ownerFundedOfferAuthority),null);assert.equal(db.prepare('SELECT total_changes() n').get().n,beforeRead);assert.equal(p.firms[firm].fundedJobOffer?.approvedReservedBudget??q.firms[firm].fundedJobOffer?.approvedReservedBudget,o.amount);
  const publicView=await go(e,b,null);assert.equal(publicView.firms[firm].fundedJobOffer.actualVacancy,null);assert.equal(publicView.firms[firm].ownerFundedJobOfferAvailable,undefined);assert.equal('owner' in publicView.firms[firm].fundedJobOffer,false);assert.equal('offerId' in publicView.firms[firm].fundedJobOffer,false);assert.equal('approvedReservedBudget' in publicView.firms[firm].fundedJobOffer,false);
  assert.equal(db.prepare('SELECT count(*) n FROM society_receipts WHERE actor=? AND request_id=? AND delta=0').get(a,command.request).n,1);
  await assert.rejects(go(e,a,{...command,request:'duplicate-offer-one'}));await assert.rejects(go(e,a,{...command,role:1}));assert.equal((await snap(e)).firms[firm].cash,cash-o.amount);
  await go(e,b,{type:'invest',firm:other,request:'fixture-other-invest'});
  await go(e,a,{type:'draw',firm,request:'fixture-original-draw'});
  s=await snap(e);assert.equal(s.firms[firm].cash,cash-o.amount-50);assert.equal(ownerFundedOfferEscrow(s,ownerFundedOfferAuthority),o.amount);assert.equal(balance(e,a),bank+50);
  assert.equal(await total(e),totalBefore);
  const cancel={type:'jobOffer',op:'cancel',request:'funded-job-cancel-one',firm,offerId:o.offerId};
  await assert.rejects(go(e,b,cancel));const [c,d]=await Promise.all([go(e,a,cancel),go(e,a,cancel)]);assert.ok(c.replay||d.replay);
  s=await snap(e);assert.equal(s.firms[firm].fundedJobOffer,undefined);assert.equal(s.firms[firm].cash,cash-50);assert.equal(ownerFundedOfferEscrow(s,ownerFundedOfferAuthority),0);assert.equal((await read()).approvedReservedBudget,0);assert.equal(await total(e),totalBefore);
  await assert.rejects(go(e,a,{...cancel,request:'duplicate-cancel-new'}));
  const newOffer={...command,request:'funded-job-offer-two'};const race=await Promise.allSettled([go(e,a,newOffer),go(e,a,{...newOffer,request:'competing-job-offer'})]);assert.equal(race.filter(x=>x.status==='fulfilled').length,1);assert.equal((await read()).approvedReservedBudget,o.amount);
  await go(e,a,{type:'hiring',firm,request:'fixture-hiring-toggle'});s=await snap(e);
  assert.equal(s.firms[firm].fundedJobOffer,undefined);assert.equal(s.firms[firm].cash,cash-50);assert.equal(s.firms[firm].hiring,false);assert.equal(await total(e),totalBefore);
  await assert.rejects(go(e,a,{...command,request:'closed-offer-one'}));
  await go(e,a,{type:'hiring',firm,request:'fixture-hiring-reopen'});const expires={...command,request:'expiring-job-offer',shiftStart:now+1000};await go(e,a,expires);const headBefore=(await readState(e.XILE_DB)).version;
  now+=1000;await go(e,a,null);s=await snap(e);assert.equal(s.firms[firm].fundedJobOffer,undefined);assert.ok((await readState(e.XILE_DB)).version>headBefore);assert.equal(s.firms[firm].cash,cash-50);assert.equal(await total(e),totalBefore);
  // Actual panel events now drive the original worker and original receipt/CAS,
  // using the existing sync command contract and actual server-derived state.
  const ownerView=await go(e,a,null);assert.equal(ownerView.firms[firm].ownerFundedJobOfferAvailable,true);
  const build=(view,request)=>mountOwnerFundedJobOffer(root(),{firm,firmState:view.firms[firm],worldNow:view.now,shiftMs,jobAt,sync:c=>go(e,a,{...c,request})});
  const publishPanel=build(ownerView,'fixture-panel-publish');assert.ok(publishPanel);await deep(publishPanel,'button').onclick();assert.match(publishPanel.textContent,/原企业服务器已确认/);
  const live=await go(e,a,null),heldByPanel=live.firms[firm].fundedJobOffer;assert.equal(heldByPanel.approvedReservedBudget,o.amount);assert.equal((await read()).offerId,'fixture-panel-publish');
  const cancelPanel=build(live,'fixture-panel-cancel');await deep(cancelPanel,'button').onclick();assert.match(cancelPanel.textContent,/原企业服务器已确认/);
  assert.equal((await read()).approvedReservedBudget,0);assert.equal((await snap(e)).firms[firm].cash,cash-50);assert.equal(await total(e),totalBefore);
  assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE json_valid(command) AND json_extract(command,'$.type')='jobOffer' AND delta<>0").get().n,0);
  console.log('original CAS/replay, firm escrow conservation, public redaction, unrelated original invest/draw, owner cancel and pause recruitment PASS');
 }finally{db.close()}
});
