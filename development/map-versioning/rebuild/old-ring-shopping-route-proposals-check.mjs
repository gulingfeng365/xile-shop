// Independent source-only static receipt regression. No game launch.
import assert from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {reviewExactOldRingRetention,reviewExactShoppingAlternatives} from './old-ring-shopping-route-proposals.mjs';
function captureShopping(input){
 const rows=[];const r=reviewExactShoppingAlternatives({...input,onDistrict:d=>{for(const x of d.proposals){const p=x.proposal;rows.push({district:d.district,...(x.type==='shopping-walk'?{oldWalkSlot:x.id}:{oldRouteSlot:x.original[1]}),home:p.home,shop:p.shop,line:p.line,entry:p.entry,exit:p.exit,existingRouteSlot:p.existingRouteSlot,originalRecordDigest:x.originalRecordDigest,proposalDigest:hash(x),entryWalkForwardM:p.entryAccess.walk.forward.distanceM,entryWalkBackM:p.entryAccess.walk.return.distanceM,shopWalkForwardM:p.exitAccess.walk.forward.distanceM,shopWalkBackM:p.exitAccess.walk.return.distanceM});}}});
 return {r,rows,digest:hash(rows)};
}
function captureRings(input){
 let addedCrossings=0,addedTurns=0,lostTurns=0;
 const r=reviewExactOldRingRetention({...input,onDistrict:d=>{for(const p of d.retainedProposals){addedCrossings+=p.addedCrossings.length;addedTurns+=p.addedTurns.length;lostTurns+=p.lostTurns.length;assert.deepEqual(p.oldGeometry.lanes,p.proposalGeometry.lanes);assert.deepEqual(p.oldGeometry.sidewalks,p.proposalGeometry.sidewalks);assert.deepEqual(p.driveForward.streets,[p.oldId]);assert.deepEqual(p.driveReturn.streets,[p.oldId]);assert.equal(p.actualFormalRoadRetained,null);}}});
 const modes={};for(const c of r.sourceContacts){const q=modes[c.mode]??={total:0,oldOnly:0,newOnly:0,both:0,newSolid:0};q.total++;const a=c.contacts.some(x=>x.oldEnvelope),b=c.contacts.some(x=>x.newEnvelope);q[a&&b?'both':a?'oldOnly':'newOnly']++;q.newSolid+=Number(c.contacts.some(x=>x.newSolid));}
 return {r,modes,addedCrossings,addedTurns,lostTurns,digest:hash(r)};
}
export function verifyActualOldRingShoppingProposals({parentRoot,priorDraftRoot,supplementRoot}){
 const a={parentRoot,priorDraftRoot},b={...a,supplementRoot};
 const old=captureRings(a),extra=captureRings(b),shop=captureShopping(a),suppShop=captureShopping(b);
 assert.deepEqual([old.r.originalMissingRings,old.r.proposedRings,old.r.blockedRings,old.r.shoppingChecked,old.r.shoppingProposed,old.r.shoppingBlocked],[1011,898,113,2299,0,40]);
 assert.deepEqual([old.addedCrossings,old.addedTurns,old.lostTurns],[1084,5,0]);
 assert.deepEqual(old.modes,{'航空':{total:3,oldOnly:1,newOnly:2,both:0,newSolid:1},'公交':{total:10,oldOnly:3,newOnly:4,both:3,newSolid:7},'城市轨道':{total:16,oldOnly:7,newOnly:6,both:3,newSolid:8}});
 assert.equal(old.digest,'476af3c505b55be6570f75393cd54eebbf08d53c3530f9604f19021d1ae30043');
 assert.deepEqual([extra.r.originalMissingRings,extra.r.proposedRings,extra.r.blockedRings,extra.r.shoppingChecked,extra.r.shoppingProposed,extra.r.shoppingBlocked],[726,688,38,702,0,137]);
 assert.deepEqual([extra.addedCrossings,extra.addedTurns,extra.lostTurns],[837,3,0]);
 assert.deepEqual(extra.modes,{'航空':{total:7,oldOnly:3,newOnly:0,both:4,newSolid:3},'公交':{total:10,oldOnly:5,newOnly:3,both:2,newSolid:5},'城市轨道':{total:21,oldOnly:8,newOnly:5,both:8,newSolid:12}});
 assert.equal(extra.digest,'3c128af4a7cf1b89f856d55470be8de0bc60272188a1f3ca706b4bf91b222be2');
 assert.deepEqual(shop.r.counts,{shoppingRoutesChecked:382,shoppingRoutesFailed:0,shoppingDoorChecked:16840,shoppingDoorFailed:90,shoppingWalkChecked:57,shoppingWalkFailed:57,proposed:55,blocked:92});
 assert.equal(hash(shop.r),'c6cc9d2a2e61ab484ed87e9585de90c09e66e63606a19dd496c59294754de8ec');
 assert.equal(shop.digest,'a7e389ab162e01dcb8c860db8a5db2fd9ce82ef5c3e115497ef8a78a2280c4fe');assert.ok(shop.rows.every(x=>x.existingRouteSlot!==null));
 assert.deepEqual(suppShop.r.counts,{shoppingRoutesChecked:130,shoppingRoutesFailed:3,shoppingDoorChecked:5433,shoppingDoorFailed:305,shoppingWalkChecked:2,shoppingWalkFailed:0,proposed:144,blocked:161});
 assert.equal(hash(suppShop.r),'af3a47c10f92a7ee6740c875a4ee787e0b10ffb024785f942d7dc6a78241f690');
 assert.equal(suppShop.digest,'41784e271f01da349e769bfa56ca929eaacc0ecaaaada05bed87a6dcda43c9a0');assert.ok(suppShop.rows.every(x=>x.district==='YD-XL-XLC-YX'&&x.existingRouteSlot===null));
 return {sourceOnly:true,mayActivate:false,oldRingDigest:old.digest,supplementRingDigest:extra.digest,oldShoppingDigest:hash(shop.r),supplementShoppingDigest:hash(suppShop.r),oldShoppingRowsDigest:shop.digest,supplementShoppingRowsDigest:suppShop.digest};
}
if(import.meta.main){
 const [parentRoot,priorDraftRoot,supplementRoot]=process.argv.slice(2);
 assert.ok(parentRoot&&priorDraftRoot&&supplementRoot,'exact original, V3, supplement dirs required');
 console.log(JSON.stringify(verifyActualOldRingShoppingProposals({parentRoot,priorDraftRoot,supplementRoot})));
}
