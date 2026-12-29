import test from 'node:test';
import assert from 'node:assert/strict';
import {settleHome,homeQuote} from '../society/home-market.mjs';
import {apartment,wards} from '../../site/city2d-atlas.js';
import {shiftMs} from '../../site/city2d-jobs.js';
import {createOwnNativeHousingQualification} from './xl-map-02-c-owner-qualification.mjs';
function nativeFrame(op='rent'){
 const unit=12,city=wards[unit].city,world={tick:4,people:{isolated:{cid:'isolated-native-role',generation:1}},firms:[]};
 world.firms[city*12+9]={open:true,cash:1000000};
 const quote=homeQuote(unit,new Map());settleHome(world,'isolated',{type:'homeMarket',op,unit,revision:0,price:op==='rent'?quote.rent:quote.buy});
 const person=world.people.isolated,record=person.lease??person.homeTitle;
 return {context:{building:apartment(unit).id,homeId:record.home,candidateScopeDigest:'a'.repeat(64)},frame:{scope:'own-native-housing-read-v1',authorityVerified:true,ownPrincipalVerified:true,roleEligibleVerified:true,worldId:'YD',epochId:'isolated-epoch',epochAt:1,worldVersion:2,tick:world.tick,clockWorldMs:world.tick*shiftMs,sourceDigest:'b'.repeat(64),candidateScopeDigest:'a'.repeat(64),person},world};
}
const request=new Request('https://isolated.example');
test('canonical native rent/title records verify exact own old binding only; no actual candidate entry',async()=>{
 for(const op of ['rent','buy']){
  const {context,frame,world}=nativeFrame(op),before=JSON.stringify(world),reader=createOwnNativeHousingQualification({readCurrentOwnHousingFrame:()=>frame,verifyOwnerFrame:f=>f===frame});
  const result=await reader(request,context);
  assert.equal(result.status,op==='rent'?'own-native-lease-binding-verified':'own-native-title-binding-verified');
  assert.equal(result.ownerEvidence,'verified-own-binding-only');assert.equal(result.mayEnter,false);assert.equal(result.formalEntryEligible,null);assert.equal(result.authorizesLease,false);
  assert.ok(!Object.hasOwn(result,'person')&&!Object.hasOwn(result,'lease')&&!Object.hasOwn(result,'homeTitle'));
  assert.equal(JSON.stringify(world),before);
  const other=await reader(request,{...context,homeId:context.homeId.replace(/01$/,'04')});
  assert.equal(other.status,'own-native-binding-not-selected-address');
 }
});
test('stale, absent, unverified, wrong scope and expired original bindings fail closed',async()=>{
 const {context,frame}=nativeFrame();
 assert.equal((await createOwnNativeHousingQualification()(request,context)).status,'owner-evidence-unavailable');
 const denied=createOwnNativeHousingQualification({readCurrentOwnHousingFrame:()=>frame,verifyOwnerFrame:()=>false});
 assert.equal((await denied(request,context)).ownerEvidence,'unknown');
 const expired=structuredClone(frame);expired.clockWorldMs=expired.person.lease.until*shiftMs;
 assert.equal((await createOwnNativeHousingQualification({readCurrentOwnHousingFrame:()=>expired,verifyOwnerFrame:()=>true})(request,context)).status,'own-native-binding-expired');
 const legacy=structuredClone(frame);delete legacy.person.lease.home;
 assert.equal((await createOwnNativeHousingQualification({readCurrentOwnHousingFrame:()=>legacy,verifyOwnerFrame:()=>true})(request,context)).status,'legacy-address-binding-unverified');
 const stale=structuredClone(frame);let n=0;const read=()=>{if(n++>0)stale.worldVersion++;return stale;};
 assert.equal((await createOwnNativeHousingQualification({readCurrentOwnHousingFrame:read,verifyOwnerFrame:()=>true})(request,context)).status,'owner-evidence-changed');
 assert.equal((await createOwnNativeHousingQualification({readCurrentOwnHousingFrame:()=>frame,verifyOwnerFrame:()=>true})(request,{...context,candidateScopeDigest:'c'.repeat(64)})).ownerEvidence,'unknown');
});
