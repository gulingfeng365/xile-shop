// Run with Node 24 --experimental-vm-modules. Pin real #1010 source inputs:
// XILE_LINKED_SOURCE_ROOT=<read-only checkout of 845a66de29f...>
// XILE_CURRENT_SOURCE_ROOT=<read-only integration checkout, or source mirror>
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {mountOwnerFundedJobOffer} from '../../site/city2d-owner-funded-job-offer.js';
import {DatabaseSync} from 'node:sqlite';
import {createContext,SourceTextModule,SyntheticModule} from 'node:vm';
import {createOwnerFundedOfferEconomy,ownerFundedOfferQuote,ownerFundedOrganizationCashTotal,ownerFundedEconomyAuthority} from './world63-owner-funded-offer-economy.mjs';
const linkedRoot=process.env.XILE_LINKED_SOURCE_ROOT,currentRoot=process.env.XILE_CURRENT_SOURCE_ROOT;
const exact=(root,path,sha)=>{const b=readFileSync(join(root,path));assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,path);return b.toString('utf8')};
const m='development/society/';
const text=(path,sha)=>exact(linkedRoot,path,sha);
const noImports=src=>src.replace(/^import[^\n]*\n/gm,'').replace(/^export /gm,'');
function extract(src,from,to){const a=src.indexOf(from),b=src.indexOf(to,a);assert.ok(a>=0&&b>a,from);return src.slice(a,b)}
function evaluate(src,bindings,outputs){return new Function(...Object.keys(bindings),noImports(src)+'\nreturn {'+outputs.join(',')+'}')( ...Object.values(bindings))}
const jobs=text('site/city2d-jobs.js','b9d89c93e0bea0663c36038a0b5fc228769fd23e');
const catalog=evaluate(extract(jobs,'export const industries=','// Products')+'\n'+extract(jobs,'const specialties=','export function shiftIssue'),{},['jobAt','industries']);
const shiftMs=4*3600000;
const credit=evaluate(text(m+'world63-credit-market.mjs','837abc0dd4609844647fdaf85a938d6bff25f882'),{},['operatingCash','reservedDeposits']);
const career=evaluate(text(m+'world63-career-development.mjs','8a8fe60ce6912b18ab3e14ed9611a64abade1d72'),{jobAt:catalog.jobAt,shiftMs},['careerJob','trainingPlans','sameTraining','needsTraining']);
const labor=evaluate(text(m+'world63-labor-relations.mjs','8e22d64be3ae04402dad9e5528b23fcf8d3678c0'),{...career,operatingCash:credit.operatingCash,jobAt:catalog.jobAt,industries:catalog.industries,shiftMs},['laborPay','roleOnStrike']);
const linked=evaluate(text(m+'world63-linked-simulation.mjs','494692a4ac6f58e365f575e40c29653c56d5a501'),{careerJob:career.careerJob,laborPay:labor.laborPay},['jobOffer']);
const books=evaluate(text(m+'world63-firm-books.mjs','46dc2b890736e8513b775bce51cb1c55c4223ef0'),{},['operationsSummary']);
const fundedModule=readFileSync(new URL('./world63-owner-funded-job-offer.mjs',import.meta.url),'utf8');
const adapter=await import('./world63-owner-funded-offer-economy.mjs');
const owner='fixture-owner-one',other='fixture-owner-two';
const baseFirm=(i)=>({city:0,sector:i%12,name:'fixture-'+i,cash:100,stock:1,staff:[],owner:null,open:true,hiring:true,sealed:0});
function fixture(){
 const firms=Array.from({length:13},(_,i)=>baseFirm(i)),f={...baseFirm(12),city:0,sector:6,name:'fixture-registered-retail',sites:[0],owner,privateOwner:true,cash:500,pnl:{revenue:20,wages:5,costs:3,netProfit:12},round:0,labor:{round:0,owner,agreement:{from:0,until:9,bonus:4}}};firms[12]=f;
 return {format:2,now:1000,tick:1,people:{[owner]:{firm:null,role:null,xp:{6:9},finance:{term:{bank:3,principal:98,interest:1}}},[other]:{firm:null,role:null}},firms,npcs:[],cases:[],projects:[]}
}
const linkedPolicy=()=>createOwnerFundedOfferEconomy({enabled:true,mode:'linked',jobAt:catalog.jobAt,operatingCash:credit.operatingCash,jobOffer:linked.jobOffer,roleOnStrike:labor.roleOnStrike},ownerFundedEconomyAuthority);
const originalPolicy=()=>createOwnerFundedOfferEconomy({enabled:true,mode:'original',jobAt:catalog.jobAt},ownerFundedEconomyAuthority);
function q(policy,s,i,role=0){return ownerFundedOfferQuote(policy,s,s.firms[i],i,role,ownerFundedEconomyAuthority)}
// Only the previously validated physical geometry is bounded by a synthetic
// one-front fixture here. The tested budget/role/receipt functions are the
// actual source. No production map/occupancy or candidate is implied.
async function core(){
 const ctx=createContext({console});const source=new SourceTextModule(fundedModule,{context:ctx});
 const map={venues:new Map(),syncWorks(){},syncSites(){},syncFronts(fronts){for(const [firm,f] of fronts)for(const k of f.sites)this.venues.set('front-'+f.city+'-'+k,{firm,sector:f.sector,city:f.city})}};
 const exports={
  './world63-owner-funded-offer-economy.mjs':adapter,
  '../../site/city2d-jobs.js':{shiftMs,frontage:(city,i)=>({id:'front-'+city+'-'+i}),towns:['Fixture city']},
  '../../site/city2d-region.js':{region:x=>x,simulate:()=>({})},
  '../../site/city2d-roam.js':{expand:()=>map},
  './world63-workplace-space.mjs':{workplaceSpace:(_,plotId)=>{const g=map.venues.get(plotId);return g&&{type:'firm',scope:'world63-workplace-v1',city:g.city,sector:g.sector,plotId,stations:[{id:plotId+':1:base-0',capacity:1,roles:['base:0']}]}}}
 };
 await source.link(spec=>{const v=exports[spec];assert.ok(v,spec);return new SyntheticModule(Object.keys(v),function(){for(const k of Object.keys(v))this.setExport(k,v[k])},{context:ctx})});await source.evaluate();return source.namespace
}
const model=text(m+'model.mjs','32d8e8580ead65ba15ad378ec5c1d302f845c456');
function originalDraw(s,i){
 const line=model.split('\n').find(l=>l.includes("case 'draw':"));
 assert.equal(line.trim(),"case 'draw':check(own&&validFirm(f)&&!f.debt&&f.cash>=250);f.cash-=50;delta=50;break;");
 const f=s.firms[i];return new Function('f','own','validFirm','check','delta','switch("draw"){'+line+'}return delta;')(f,true,g=>g.open&&!g.sealed,x=>assert.ok(x),0)
}
test('actual linked quote, default off, operating cash and original SQLite CAS with no extra P&L',async()=>{
 let s=fixture();const original=originalPolicy(),lp=linkedPolicy();
 s.people[owner].cid='fixture-owner-cid';s.people[owner].generation=1;
 const gate={WORLD63_OWNER_FUNDED_JOB_OFFER:adapter.ownerFundedOfferFeature,WORLD63_OWNER_FUNDED_JOB_OFFER_UID:owner,WORLD63_OWNER_FUNDED_JOB_OFFER_CID:'fixture-owner-cid',WORLD63_OWNER_FUNDED_JOB_OFFER_GENERATION:'1',WORLD63_OWNER_FUNDED_JOB_OFFER_FIRM:'12'};
 assert.equal(adapter.readOwnerFundedOfferGate({},true,owner,s),null);assert.equal(adapter.readOwnerFundedOfferGate(gate,false,owner,s),null);assert.equal(adapter.readOwnerFundedOfferGate(gate,true,other,s),null);assert.equal(adapter.readOwnerFundedOfferGate({...gate,WORLD63_OWNER_FUNDED_JOB_OFFER_CID:'wrong'},true,owner,s),null);assert.equal(adapter.readOwnerFundedOfferGate({...gate,WORLD63_OWNER_FUNDED_JOB_OFFER_GENERATION:'2'},true,owner,s),null);assert.equal(adapter.readOwnerFundedOfferGate({...gate,WORLD63_OWNER_FUNDED_JOB_OFFER_FIRM:'3'},true,owner,s),null);assert.equal(adapter.readOwnerFundedOfferGate(gate,true,owner,s),12);
 assert.equal(q(original,s,12),null,'old build cannot infer existing linked deposits');const originalNoTerm=fixture();delete originalNoTerm.people[owner].finance.term;assert.equal(q(original,originalNoTerm,12).quote,12);const protectedOriginal=createOwnerFundedOfferEconomy({enabled:true,mode:'original',jobAt:catalog.jobAt,operatingCash:credit.operatingCash},ownerFundedEconomyAuthority);assert.equal(q(protectedOriginal,s,3).operatingCash,1);assert.equal(q(protectedOriginal,s,3).cashBasis,'linked-operating-cash-v1');const L=q(lp,s,12);assert.equal(L.quote,16);assert.equal(L.operatingCash,500);assert.equal(L.source,'linked-nonpersonal-role-quote-v1');
 assert.equal(q(lp,s,3).operatingCash,1);assert.equal(q(lp,s,3).canFund,false);assert.equal(q(lp,s,3).quote,12);
 assert.equal(createOwnerFundedOfferEconomy({mode:'original',jobAt:catalog.jobAt},ownerFundedEconomyAuthority),null);
 assert.equal(createOwnerFundedOfferEconomy({enabled:true,mode:'linked',jobAt:catalog.jobAt},ownerFundedEconomyAuthority),null);
 assert.equal(q({mode:'linked'},s,12),null);
 const malformed=fixture();malformed.people[owner].finance.term.principal=undefined;assert.equal(q(lp,malformed,3),null);
 const corrupted=createOwnerFundedOfferEconomy({enabled:true,mode:'linked',jobAt:catalog.jobAt,operatingCash:()=>100000,jobOffer:linked.jobOffer,roleOnStrike:labor.roleOnStrike},ownerFundedEconomyAuthority);assert.equal(q(corrupted,s,12),null);
 const converted=fixture();converted.firms[12].innovation={level:1};assert.equal(q(lp,converted,12,1),null,'candidate credential unknown, no invented role quote');
 const c=await core(),auth=c.ownerFundedOfferAuthority;
 const command={type:'jobOffer',op:'publish',firm:12,role:0,shiftStart:2000,request:'fixture-funded-offer',quote:16};
 assert.equal(c.applyOwnerFundedOffer(s,owner,command,auth,null).code,'unverified-or-disabled-economy');
 assert.equal(c.applyOwnerFundedOffer(s,owner,{...command,quote:12},auth,lp).code,'quote-changed');
 assert.equal(s.firms[12].cash,500);assert.equal(s.firms[12].fundedJobOffer,undefined);
 s=originalNoTerm;
 const sqls=[['database/schema.sql','0bb8b1d2778404af877c0aa61c229836c2f67840'],['database/migrations/youdan-bank.sql','e972508f6d8a3f894b7450fd3d38d522949de7c6'],['database/migrations/city2d-society.sql','f9940a5ff339e43bd6298100a3d755aa0e5b6621']];
 const db=new DatabaseSync(':memory:');for(const [p,h] of sqls)db.exec(exact(currentRoot,p,h));exact(currentRoot,m+'storage.mjs','2032c807baf778cd54cd16cb1b82d28f1af4d9e9');const storage=await import(pathToFileURL(join(currentRoot,m+'storage.mjs')).href);
 for(const actor of [owner,other]){db.prepare("INSERT INTO users VALUES(?,?,'','',0,'')").run(actor,actor);db.prepare("INSERT INTO bank_accounts VALUES(?,?,?,0,'')").run(actor,1000,actor)}
 const d1={prepare(sql){const stmt=db.prepare(sql);const bind=(...a)=>({first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>stmt.run(...a)});return {...bind(),bind}}};
 function commit(row,actor,a,delta){const version=row.version+1;db.exec('BEGIN IMMEDIATE');try{db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,a.request,JSON.stringify(a),delta,version,row.state.now);for(const stmt of storage.writeState(d1,row.state,version,row.previous))stmt.run();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
 commit({version:0,state:s,previous:new Map()},owner,{request:'fixture-initial'},0);
 const snap=()=>storage.readState(d1);
 const bank=()=>db.prepare('SELECT sum(deposit) n FROM bank_accounts').get().n;
 const total=async()=>ownerFundedOrganizationCashTotal((await snap()).state,c.ownerFundedOfferEscrow((await snap()).state,auth),ownerFundedEconomyAuthority)+bank();
 try{
  const baseline=await total(),pnl=books.operationsSummary(s.firms[12]);const a=await snap(),b=await snap();
  assert.equal(c.applyOwnerFundedOffer(a.state,owner,command,auth,lp).ok,true);const competing={...command,request:'competing-funded-offer'};assert.equal(c.applyOwnerFundedOffer(b.state,owner,competing,auth,lp).ok,true);
  commit(a,owner,command,0);assert.throws(()=>commit(b,owner,competing,0),/society_conflict/);
  let state=(await snap()).state;assert.equal(state.firms[12].cash,484);assert.equal(c.ownerFundedOfferEscrow(state,auth),16);assert.deepEqual(books.operationsSummary(state.firms[12]),pnl);assert.equal(await total(),baseline);
  const ev=await c.readOwnerFundedOfferEvidence(d1,owner,12,auth);assert.equal(ev.approvedReservedBudget,16);assert.equal(ev.cashBasis,'linked-operating-cash-v1');assert.equal(ev.quoteBasis,'linked-nonpersonal-role-quote-v1');assert.equal(ev.actualVacancy,null);
  const replay=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(owner,command.request);assert.equal(replay.command,JSON.stringify(command));assert.equal(c.applyOwnerFundedOffer(state,owner,command,auth,lp).ok,false);
  const ordinary=await snap(),delta=originalDraw(ordinary.state,12);assert.equal(delta,50);commit(ordinary,owner,{type:'draw',firm:12,request:'original-draw'},delta);assert.equal(await total(),baseline);
  const afterDraw=await snap();assert.equal(afterDraw.state.firms[12].cash,434);assert.deepEqual(books.operationsSummary(afterDraw.state.firms[12]),pnl);
  const cancel={type:'jobOffer',op:'cancel',firm:12,offerId:command.request,request:'fixture-cancel-offer'};
  // Existing funded offer remains recoverable even after feature is disabled.
  assert.equal(c.applyOwnerFundedOffer(afterDraw.state,owner,cancel,auth,null).ok,true);commit(afterDraw,owner,cancel,0);
  state=(await snap()).state;assert.equal(state.firms[12].cash,450);assert.equal(c.ownerFundedOfferEscrow(state,auth),0);assert.equal(await total(),baseline);assert.deepEqual(books.operationsSummary(state.firms[12]),pnl);assert.equal(c.applyOwnerFundedOffer(state,owner,cancel,auth,null).ok,false);
  assert.equal((await c.readOwnerFundedOfferEvidence(d1,owner,12,auth)).approvedReservedBudget,0);
  const legacy={...command,request:'original-source-offer',quote:12};const r=await snap();assert.equal(c.applyOwnerFundedOffer(r.state,owner,legacy,auth,original).ok,true);commit(r,owner,legacy,0);assert.equal(await total(),baseline);
  const r2=await snap();assert.equal(c.applyOwnerFundedOffer(r2.state,owner,{...cancel,request:'original-source-cancel',offerId:legacy.request},auth,null).ok,true);commit(r2,owner,{...cancel,request:'original-source-cancel',offerId:legacy.request},0);assert.equal(await total(),baseline);
  // UI events use the exact new server quote and original receipt+state CAS.
  class E{constructor(tag,doc){Object.assign(this,{tag,ownerDocument:doc,children:[],dataset:{},isConnected:true,value:'',label:'',disabled:false})}append(...x){this.children.push(...x)}setAttribute(){}set textContent(x){this.label=x;this.children=[]}get textContent(){return [this.label,...this.children.map(c=>c.textContent)].join(' ')}}
  const doc={createElement:tag=>new E(tag,doc)},deep=(n,t)=>n.tag===t?n:n.children.map(x=>deep(x,t)).find(Boolean);
  const project=async()=>{const {state}=await snap(),f=state.firms[12],firms=[];firms[12]={...f,mine:true,ownerFundedJobOfferAvailable:true,ownerFundedJobOfferQuotes:adapter.ownerFundedOfferQuotes(lp,state,f,12,ownerFundedEconomyAuthority),fundedJobOffer:c.viewOwnerFundedOffer(f,12,owner,state.now)};return{firms,now:state.now}};
  const panel=async request=>{const v=await project();return mountOwnerFundedJobOffer(new E('main',doc),{firm:12,firmState:v.firms[12],worldNow:v.now,shiftMs,jobAt:catalog.jobAt,sync:async input=>{const row=await snap(),cmd={...input,request};const x=c.applyOwnerFundedOffer(row.state,owner,cmd,auth,lp);assert.equal(x.ok,true);commit(row,owner,cmd,0);return project()}})};
  const ui=await panel('native-ui-linked-offer');await deep(ui,'button').onclick();assert.match(ui.textContent,/原企业服务器已确认/);assert.equal((await c.readOwnerFundedOfferEvidence(d1,owner,12,auth)).approvedReservedBudget,16);
  const uiCancel=await panel('native-ui-linked-cancel');await deep(uiCancel,'button').onclick();assert.match(uiCancel.textContent,/原企业服务器已确认/);assert.equal((await c.readOwnerFundedOfferEvidence(d1,owner,12,auth)).approvedReservedBudget,0);assert.equal(await total(),baseline);assert.deepEqual(books.operationsSummary((await snap()).state.firms[12]),pnl);
  assert.equal(db.prepare("SELECT count(*) n FROM society_receipts WHERE json_valid(command) AND json_extract(command,'$.type')='jobOffer' AND delta<>0").get().n,0);
  console.log('Actual #1010 role+contract quote 16, actual bank operatingCash 1 vs raw100, original quote12, default-off and stale quote rejected, true original SQLite CAS, owner reserve/cancel, original draw and P&L conserved; geometry fixture only');
 }finally{db.close()}
});
