// Reproducible verification of the original signed static audit artifact.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {actualNativeAssetPins,inputPins} from './residential-curb-native-contact-candidate.mjs';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const keys=['bays','contact','edgeOpen','staticLaneCentre8uBothWays','staticFootway8uBothWays','failedRect','failedEdge','failedLaneClear','failedFootClear','crossEdge'];
export function verifyResidentialCurbEvidence(manifestRaw,parts){
 const m=JSON.parse(manifestRaw);assert.deepEqual(m.inputPins,inputPins);assert.deepEqual(m.actualNativeAssetPins,actualNativeAssetPins);assert.deepEqual(m.originalMapPin,expectedSchoolSourcePin);
 assert.equal(m.stateParts.length,12);assert.equal(parts.length,12);const rows=[],seen=new Set();
 for(const p of m.stateParts){
  const supplied=parts.filter(x=>x.state===p.state);assert.equal(supplied.length,1);assert.equal(sha(supplied[0].content),p.wrapperSha);
  const w=JSON.parse(supplied[0].content);assert.equal(w.state,p.state);const raw=gunzipSync(Buffer.from(w.gzip,'base64'));assert.equal(sha(raw),p.rawSha);
  const rs=JSON.parse(raw);assert.equal(rs.length,p.count);for(const r of rs){
   assert.ok(!seen.has(r.district)&&r.district.startsWith('YD-'+p.state+'-'));seen.add(r.district);rows.push(r);
   for(const k of keys){assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0);assert.equal(r[k],Object.values(r.byType).reduce((n,t)=>n+t[k],0));}
   assert.equal(r.bays,r.priorBayCount);assert.equal(r.bays,r.contact+r.failedRect);assert.equal(r.contact,r.edgeOpen+r.failedEdge);
   assert.equal(r.edgeOpen,r.staticLaneCentre8uBothWays+r.failedLaneClear);assert.equal(r.edgeOpen,r.staticFootway8uBothWays+r.failedFootClear);
   assert.ok(/^[a-f0-9]{64}$/.test(r.contactDigest)&&/^[a-f0-9]{64}$/.test(r.sourceDigest)&&/^[a-f0-9]{64}$/.test(r.adminDigest));
   for(const k of ['actualHouseholdParkingRights','actualRegisteredVehicles','actualParkingOccupancy','actualVehicleManeuver','actualNetworkRoute','actualDynamicTraffic','actualDriveway'])assert.equal(r[k],null);
   assert.equal(r.actualNewBays,0);assert.equal(r.formalWriteAuthorized,false);assert.equal(r.mayActivate,false);
   assert.ok(r.bodyEnvelopeRepresentativeContacts.every(x=>x.actualVehicleManeuver===null&&typeof x.staticLateralTranslationProxy==='boolean'));
  }
 }
 assert.equal(rows.length,296);assert.equal(rows.reduce((n,r)=>n+r.bays,0),10011446);
 const totals=Object.fromEntries(keys.map(k=>[k,rows.reduce((n,r)=>n+r[k],0)]));assert.deepEqual(m.totals,totals);
 const t={};for(const r of rows)for(const [name,n] of Object.entries(r.byType)){const z=t[name]??(t[name]=Object.fromEntries(keys.map(k=>[k,0])));for(const k of keys)z[k]+=n[k];}
 assert.deepEqual(m.byType,t);assert.equal(m.inheritedEquivalentDistricts.length,87);assert.equal(m.representativeExactEquality.length,3);
 assert.ok(m.representativeExactEquality.every(x=>x.exactRowEquality&&m.inheritedEquivalentDistricts.includes(x.district)&&rows.find(r=>r.district===x.district)?.contactDigest===x.contactDigest));
 assert.equal(m.actualR1260DistrictCount,212);assert.equal(m.inheritedEquivalentDistricts.every(id=>seen.has(id)),true);
 assert.equal(m.fleet.actualRuntimeSha,inputPins.vehicleRuntime);assert.equal(m.fleet.actualOwnerSha,inputPins.householdOwner);assert.equal(m.fleet.rows.length,50);assert.equal(m.fleet.rows.filter(x=>x.bodyFitsStandardBay).length,49);assert.equal(m.fleet.rows.filter(x=>x.bodyFitsStandardBayWithConservative8uEachSide).length,48);
 assert.equal(m.fleet.formalWriteAuthorized,false);assert.equal(m.fleet.mayActivate,false);assert.equal(m.formalWriteAuthorized,false);assert.equal(m.mayActivate,false);
 return {rows,totals,byType:t};
}
