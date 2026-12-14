
import test from 'node:test';import assert from 'node:assert/strict';
import {deriveFederalPrimeMinisterEntitlement,confirmFederalPrimeMinister,validatePresidentialContest} from './federal-government-formation.mjs';
const elect={electionId:'federal-1',verified:true,certified:true,kind:'chamber-election',tier:'federal',status:'final',certification:'seal-1',totalSeats:500,independentSeats:150,
parties:[{partyId:'democratic-alliance',seats:140,votes:12},{partyId:'social-democratic',seats:130,votes:120},{partyId:'conservative',seats:80,votes:130}]};
test('largest parliamentary seat count rather than popular votes or independent lane',()=>{
 const o=deriveFederalPrimeMinisterEntitlement(elect);assert.equal(o.partyId,'democratic-alliance');
 assert.throws(()=>deriveFederalPrimeMinisterEntitlement({...elect,certified:false}),/certified/);
 const tie={...elect,parties:[{partyId:'democratic-alliance',seats:140},{partyId:'social-democratic',seats:140},{partyId:'conservative',seats:70}]};
 assert.equal(deriveFederalPrimeMinisterEntitlement(tie).partyId,null);
 assert.throws(()=>confirmFederalPrimeMinister({election:elect,nomination:{}}),/signed/);
 const partyId='democratic-alliance',personId='game-person';
 assert.equal(confirmFederalPrimeMinister({election:elect,nomination:{kind:'prime-minister-nomination',verified:true,electionId:'federal-1',certification:'seal-1',partyId,personId},actorVerification:{verified:true,partyId,personId}}).personId,personId);
});
test('presidential race is separate and superadmin only, even if chamber result exists',()=>{
 const p={id:'president-1',kind:'presidential-election',scope:'federal',clock:'wall',opensAt:1000,closesAt:9000,candidates:['candidate-1','candidate-2']};
 const readiness={verified:true,id:p.id,presidentialCandidatesVerified:true,electorRollVerified:true,stationPlanVerified:true,candidateIds:p.candidates};
 assert.throws(()=>validatePresidentialContest(p,{session:{verified:true,role:'admin'},readiness}),/super-admin/);
 assert.throws(()=>validatePresidentialContest(p,{session:{verified:true,role:'super-admin'},readiness:elect}),/signed/);
 assert.equal(validatePresidentialContest(p,{session:{verified:true,role:'super-admin'},readiness}).ballot,'one-person-one-vote');
});
