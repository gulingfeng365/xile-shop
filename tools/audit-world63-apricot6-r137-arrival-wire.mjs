// node tools/audit-world63-apricot6-r137-arrival-wire.mjs < named-version.json
// Read the named Worker version with modules. No website/D1 access or writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const version=JSON.parse(readFileSync(0,'utf8')).result;
assert.equal(version.id,'27efe3b1-0af4-4424-87c1-084dc7b28824');
const module=version.modules.find(m=>m.name==='worker.mjs');
const raw=Buffer.from(module.content_base64,'base64'),source=raw.toString('utf8');
const sha=createHash('sha256').update(raw).digest('hex');
assert.equal(sha,'cd920eb69edb902c920b25f3ee15447d1931e741bf2118d7058b69c969c4fad3');
const found=['world63-dual-phase-v1','motionMs','INSERT INTO society_presence','UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y'];
const missing=['apricot-north-bus:06','world63_apricot6_exit_commit','world63_apricot6_exit_motion','world63_apricot6_motion_control','apricot6-active-seat','frameRevision','blockerRevision','readCommittedSeatedMotion'];
for(const key of found)assert(source.includes(key),'Missing advertised source '+key);
for(const key of missing)assert(!source.includes(key),'New source must be reviewed: '+key);
const embedded=source.match(/"\/city2d-physical-bus\.js":"([A-Za-z0-9+/=]+)"/);
assert(embedded);
const busAsset=gunzipSync(Buffer.from(embedded[1],'base64')).toString('utf8');
assert(busAsset.includes('apricot-north-bus:06')&&busAsset.includes('compiledPhysicalBusAt'));
console.log(JSON.stringify({version:version.id,sha,found,missing,firstMissing:'same-frame original service docking event',ready:false}));
