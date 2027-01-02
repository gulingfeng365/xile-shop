// Validate the durable original-map, exact-source static evidence only.
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';
import {actualEntryPin,actualFloorPins,actualNativePins} from './original-residential-retail-floor-door-audit.mjs';
import {expectedSchoolSourcePin} from './school-campus-site-review.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const extKeys=['buildings','framePass','aperturePass','streetBothPass','failedFrame','failedAperture','failedStreet'];
const add=(a,b,w=1)=>{for(const [k,v] of Object.entries(b)){assert.ok(Number.isSafeInteger(v)&&v>=0);a[k]=(a[k]??0)+v*w;}};
export function verifyOriginalFloorDoorEvidence(manifestRaw,parts){
 const m=JSON.parse(manifestRaw);assert.equal(m.runtimeSourceEntry,actualEntryPin);assert.deepEqual(m.actualFloorPins,actualFloorPins);assert.deepEqual(m.actualNativePins,actualNativePins);assert.deepEqual(m.originalMapPin,expectedSchoolSourcePin);
 assert.equal(m.parts.length,14);assert.equal(parts.length,14);const decoded=new Map();
 for(const p of m.parts){const a=parts.filter(x=>x.file===p.file);assert.equal(a.length,1);assert.equal(sha(a[0].content),p.wrapperSha);const w=JSON.parse(a[0].content);
  assert.equal(w.file,p.file);const bytes=gunzipSync(Buffer.from(w.gzip,'base64'));assert.equal(sha(bytes),p.rawSha);const rows=JSON.parse(bytes);assert.equal(rows.length,p.count);assert.ok(!decoded.has(p.file));decoded.set(p.file,rows);}
 const exterior=[],seen=new Set(),byType={},ext={};
 for(const [file,rows] of decoded)if(file!=='designs.json'&&file!=='profiles.json')for(const r of rows){
  assert.ok(r.district.startsWith('YD-'+file.slice(0,-5)+'-')&&!seen.has(r.district));seen.add(r.district);exterior.push(r);
  assert.ok([r.digest,r.sourceDigest,r.adminDigest].every(x=>/^[0-9a-f]{64}$/.test(x)));
  for(const k of extKeys){assert.ok(Number.isSafeInteger(r[k])&&r[k]>=0);assert.equal(r[k],Object.values(r.byType).reduce((n,t)=>n+t[k],0));}
  assert.equal(r.buildings,r.framePass+r.failedFrame);assert.equal(r.buildings,r.aperturePass+r.failedAperture);assert.equal(r.buildings,r.streetBothPass+r.failedStreet);
  add(ext,Object.fromEntries(extKeys.map(k=>[k,r[k]])));for(const [type,p] of Object.entries(r.byType))add(byType[type]??(byType[type]={}),p);
 }assert.equal(exterior.length,296);assert.deepEqual(ext,m.counts.exterior);assert.equal(ext.buildings,4840817);
 const designs=decoded.get('designs.json'),profiles=decoded.get('profiles.json'),specs=new Map();assert.equal(designs.length,466);assert.equal(profiles.length,466);
 const design={buildings:0,levels:0,slots:0,targets:0,vertical:0,errors:0},typeCount={};
 for(const r of designs){assert.ok(!specs.has(r.specDigest)&&/^[0-9a-f]{64}$/.test(r.specDigest));specs.set(r.specDigest,r);assert.ok(r.buildings>0);typeCount[r.type]=(typeCount[r.type]??0)+r.buildings;
  design.buildings+=r.buildings;design.levels+=r.levels*r.buildings;design.slots+=r.unitSlots*r.buildings;design.errors+=r.floorError*r.buildings;
  for(const k of ['public','private','service']){const p=r[k];if(Object.keys(p).length){assert.equal(p.targets,p.pass+p.blocked+p.disconnected);assert.equal(p.anchorFail,0);assert.equal(p.blocked,0);assert.equal(p.disconnected,0);design.targets+=p.targets*r.buildings;}}
  assert.equal(r.vertical.pairs,r.vertical.missing+r.vertical.reached);assert.equal(r.vertical.missing,0);design.vertical+=r.vertical.pairs*r.buildings;
 }
 assert.deepEqual(design,m.counts.weightedDesign);for(const [type,count] of Object.entries(typeCount))assert.equal(byType[type].buildings,count);
 const exact={},weighted={},pSeen=new Set();for(const p of profiles){const d=specs.get(p.specDigest);assert.ok(d&&d.type===p.type&&!pSeen.has(p.specDigest)&&p.aperture===true&&!p.error);pSeen.add(p.specDigest);
  assert.equal(p.scope.publicLocked,p.scope.publicHiddenEntryBlocked);assert.equal(p.scope.publicLocked,p.scope.privateOneVisible);assert.equal(p.scope.scopeErrors,0);add(exact,p.scope);add(weighted,p.scope,d.buildings);
 }
 assert.deepEqual(exact,m.counts.exactScope);assert.deepEqual(weighted,m.counts.weightedScope);
 assert.equal(m.sourceDesignReplayExact,true);assert.equal(m.sourceExteriorReplay.length,3);
 assert.ok(m.sourceExteriorReplay.every(p=>p.exactRowEquality&&exterior.some(x=>x.district===p.district&&x.digest===p.digest&&x.buildings===p.buildings)));
 for(const k of ['actualSiteEntry','actualTitle','actualLiftOperation','actualRoomAccess','actualPlayerIdentity','actualNewRooms'])assert.equal(m[k],null);
 assert.equal(m.newRoomsCreated,0);assert.equal(m.formalWriteAuthorized,false);assert.equal(m.mayActivate,false);
 return {exterior,designs,profiles,counts:m.counts};
}
