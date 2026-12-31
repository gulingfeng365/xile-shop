// Source-only exact anchor integration for original current model and optional
// #1010 linked source. Never mutates the shared branch or enables production.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const [kind,input,output,...rest]=process.argv.slice(2);if(!['model','worker','linked-soak'].includes(kind)||!input||!output||rest.length)throw Error('usage: model|worker|linked-soak original isolated-output');
let s=readFileSync(input,'utf8');
const linked=s.includes('import {linkedAction,linkedAct,jobOffer,shiftJob,postLabor,beforeProduction,afterProduction}')||s.includes('import {linkedAction,linkedEnabled,projectLinked}');
const apply=edits=>{for(const [a,b] of edits){if(s.split(a).length!==2)throw Error('shared exact anchor changed: '+a.slice(0,110));s=s.replace(a,b)}};
if(kind==='model'){
 const originalSig='issueVehicleInstances=false,highwayContext=null'+(linked?',linked=null':'')+'){';
 const linkedFns=linked?',operatingCash,jobOffer,roleOnStrike':'';
 const actualPolicy=linked?"createOwnerFundedOfferEconomy({enabled,mode:linked?'linked':'original',jobAt"+linkedFns+"},ownerFundedEconomyAuthority)":"linked?null:createOwnerFundedOfferEconomy({enabled,mode:'original',jobAt},ownerFundedEconomyAuthority)";
 const fields=linked?'owner,staff,violations,innovation,credit,labor,pnl':'formalPopPosts,owner,staff,violations';
 apply([
 ["import {municipalAction,municipalFormalAct}","import {applyOwnerFundedOffer,releaseOwnerFundedOffer,reconcileOwnerFundedOffers,viewOwnerFundedOffer,ownerFundedOfferAuthority} from './world63-owner-funded-job-offer.mjs';\nimport {createOwnerFundedOfferEconomy,ownerFundedOfferQuotes,ownerFundedEconomyAuthority} from './world63-owner-funded-offer-economy.mjs';\nimport {municipalAction,municipalFormalAct}"],
 ["export class RuleError extends Error {}","function fundedOfferPolicy(enabled,linked=false){return "+actualPolicy+"}\nexport class RuleError extends Error {}"],
 ["function close(s,f){\n f.open=false;","function close(s,f){\n if(f.fundedJobOffer!=null)releaseOwnerFundedOffer(s,s.firms.indexOf(f),'firm-closed',ownerFundedOfferAuthority);\n f.open=false;"],
 [" let from=s.now,shopping=false;"," let from=s.now,shopping=false,offerChanged=false;"],
 [" s.tick++;recoverObjects(s);advanceTrades(s);"," s.tick++;recoverObjects(s);advanceTrades(s);\n  offerChanged=reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority,s.tick*period)||offerChanged;"],
 [" s.now=now;\n const drivers="," s.now=now;\n offerChanged=reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority)||offerChanged;\n const drivers="],
 ["||shopping||drivers||rescued||police;","||shopping||drivers||rescued||police||offerChanged;"],
 [originalSig,originalSig.slice(0,-2)+',fundedOfferFirm=null){'],
 [" case 'invest':check(own&&f.open);"," case 'jobOffer':{\n  check(formalWorld63===true,'仅限正式企业原入口');\n  const offer=applyOwnerFundedOffer(s,id,a,ownerFundedOfferAuthority,fundedOfferPolicy(fundedOfferFirm===a.firm,"+(linked?'!!linked':'false')+"));check(offer.ok,'岗位、工位、已确认报价或实际企业资金不满足条件');\n  message=offer.status==='cancelled'?'已撤回招聘及退回企业预留资金':'已发布企业出资招聘，待独立空缺与候选资格核实';break\n }\n case 'invest':check(own&&f.open);"],
 [" p.history.unshift(message);p.history.length=Math.min(12,p.history.length);"," reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority);\n p.history.unshift(message);p.history.length=Math.min(12,p.history.length);"],
 ["export function view(s,id,focus){","export function view(s,id,focus,fundedOfferFirm=null,fundedOfferLinked=false){\n const offerEconomy=fundedOfferPolicy(Number.isSafeInteger(fundedOfferFirm)&&fundedOfferFirm>=0,fundedOfferLinked);"],
 ["firms:s.firms.map(({"+fields,"firms:s.firms.map(({fundedJobOffer,"+(linked?'formalPopPosts,':'')+fields],
 ["...f,...(f.sector===4?{formalSanitation:","...f,...(owner===id&&f.privateOwner===true&&Array.isArray(f.sites)&&f.sites.length&&((offerEconomy&&i===fundedOfferFirm)||fundedJobOffer)?{ownerFundedJobOfferAvailable:true,ownerFundedJobOfferQuotes:offerEconomy&&i===fundedOfferFirm?ownerFundedOfferQuotes(offerEconomy,s,s.firms[i],i,ownerFundedEconomyAuthority):[]}:{}),...(fundedJobOffer?{fundedJobOffer:viewOwnerFundedOffer(s.firms[i],i,id,s.now)}:{}),...(f.sector===4?{formalSanitation:"]
 ])
}else if(kind==='worker'){
 const tail=linked?"     linked?{facts}:null);":"     command.type==='highwayJourney'&&highwayEnabled(env,env[existingWorld63]===true)?{stamp:Date.now(),scope:env[existingWorld63]===true?await world63VisualReturnScope(db,user,s.people[user]):user}:null);";
 apply([
 ["import {municipalAction,municipalView}","import {readOwnerFundedOfferGate} from './world63-owner-funded-offer-economy.mjs';\nimport {municipalAction,municipalView}"],
 ["  const s=row.state??create(now),before=s.tick,shipments=s.shipments;","  const s=row.state??create(now),before=s.tick,shipments=s.shipments;\n  const fundedOfferFirm=readOwnerFundedOfferGate(env,env[existingWorld63]===true,user,s);"],
 [tail,tail.slice(0,-2)+',fundedOfferFirm);'],
 ["const projected=view(s,user,focus);","const projected=view(s,user,focus,readOwnerFundedOfferGate(env,env[existingWorld63]===true,user,s),"+(linked?'linked===true':'false')+");"]
 ])
}else{
 apply([
 ["import assert from 'node:assert/strict';","import {ownerFundedOrganizationCashTotal,ownerFundedEconomyAuthority} from '../development/society/world63-owner-funded-offer-economy.mjs';\nimport {ownerFundedOfferEscrow,ownerFundedOfferAuthority} from '../development/society/world63-owner-funded-job-offer.mjs';\nimport assert from 'node:assert/strict';"],
 ["s.firms.reduce((n,f)=>n+f.cash,0)","(ownerFundedOrganizationCashTotal(s,ownerFundedOfferEscrow(s,ownerFundedOfferAuthority),ownerFundedEconomyAuthority)??NaN)"]
 ])
}
writeFileSync(output,s);console.log(createHash('sha256').update(s).digest('hex'));
