// R860 same exact candidate main; five independent changed module hashes re-pinned.
import {readFileSync} from 'node:fs';
import {verifyWholeWorker,runRegisteredParkingHttpFixture} from './r859-registered-parking-http.mjs';
const dir=process.argv[2];if(!dir)throw Error('Supply exact packed candidate module directory');
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8'),evidence=JSON.parse(read('tools/fixtures/r860-registered-parking-http-proof.json'));
const modules=new Map(evidence.modules.map(([name])=>[name,readFileSync(dir+'/'+name,'utf8')]));
const app=await verifyWholeWorker(modules,evidence.modules);
process.env.CITY_NATIONAL='1';
const {create}=await import('../../development/society/model.mjs');
const {writeState}=await import('../../development/society/storage.mjs');
const fixture={schema:JSON.parse(read('development/society/fixtures/world63-regional-r850-native-schema.json')),source:JSON.parse(read('development/society/fixtures/world63-r857-registered-owner-evidence.json')),core:read('development/society/world63-regional-collision-coordinator-candidate.sql'),parkFence:read('development/society/world63-regional-parked-fence-candidate.sql')};
console.log(JSON.stringify(await runRegisteredParkingHttpFixture({app,fixture,create,writeState,basicSchema:read('database/schema.sql')}),null,2));
