// Source-only model overlay. Refuses changed/shared anchors rather than replacing
// whole files. Apply only in an independently authorized integration candidate.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const argv=process.argv.slice(2);if(argv.length!==2)throw Error('expected original model source and isolated destination');
const [input,output]=argv;let s=readFileSync(input,'utf8');
const edits=[
["import {_xileG10PoliceProjectionV2}", "import {applyOwnerFundedOffer,releaseOwnerFundedOffer,reconcileOwnerFundedOffers,viewOwnerFundedOffer,ownerFundedOfferAuthority} from './world63-owner-funded-job-offer.mjs';\nimport {_xileG10PoliceProjectionV2}"],
["function close(s,f){\n f.open=false;", "function close(s,f){\n if(f.fundedJobOffer!=null)releaseOwnerFundedOffer(s,s.firms.indexOf(f),'firm-closed',ownerFundedOfferAuthority);\n f.open=false;"],
[" let from=s.now,shopping=false;", " let from=s.now,shopping=false,offerChanged=false;"],
[" s.tick++;recoverObjects(s);advanceTrades(s);"," s.tick++;recoverObjects(s);advanceTrades(s);\n  offerChanged=reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority,s.tick*period)||offerChanged;"],
[" s.now=now;\n const drivers=", " s.now=now;\n offerChanged=reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority)||offerChanged;\n const drivers="],
["||shopping||drivers||rescued||police;", "||shopping||drivers||rescued||police||offerChanged;"],
[" case 'invest':check(own&&f.open);", " case 'jobOffer':{\n  check(formalWorld63===true,'仅限正式企业原入口');\n  const offer=applyOwnerFundedOffer(s,id,a,ownerFundedOfferAuthority);check(offer.ok,'岗位、工位或实际企业资金不满足条件');\n  message=offer.status==='cancelled'?'已撤回招聘及退回企业预留资金':'已发布企业出资招聘，待独立空缺与候选资格核实';break\n }\n case 'invest':check(own&&f.open);"],
[" p.history.unshift(message);p.history.length=Math.min(12,p.history.length);"," reconcileOwnerFundedOffers(s,ownerFundedOfferAuthority);\n p.history.unshift(message);p.history.length=Math.min(12,p.history.length);"],
["firms:s.firms.map(({formalPopPosts,owner,staff,violations", "firms:s.firms.map(({fundedJobOffer,formalPopPosts,owner,staff,violations"],
["...f,...(f.sector===4?{formalSanitation:", "...f,...(owner===id&&f.privateOwner===true&&Array.isArray(f.sites)&&f.sites.length?{ownerFundedJobOfferAvailable:true}:{}),...(fundedJobOffer?{fundedJobOffer:viewOwnerFundedOffer(s.firms[i],i,id,s.now)}:{}),...(f.sector===4?{formalSanitation:"]
];
for(const [a,b] of edits){if(s.split(a).length!==2)throw Error('shared model anchor changed: '+a.slice(0,100));s=s.replace(a,b)}
writeFileSync(output,s);console.log(createHash('sha256').update(s).digest('hex'));
