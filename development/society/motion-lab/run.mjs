import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const sqlite=process.argv[2]==='sqlite';
const env={...process.env,CITY_NATIONAL:'1',REGIONAL_LOCAL_SQLITE:sqlite?'1':'0'};
delete env.REGIONAL_NATIVE_ATOMIC_ONLY;
delete env.MINIFLARE_MODULE;
if(!sqlite)env.MINIFLARE_MODULE=createRequire(import.meta.url).resolve('miniflare');
const tests=['private-scene-source','regional-scene-composition','regional-presence','regional-collision-coordinator-native'];
const child=spawnSync(process.execPath,['--test','--test-concurrency=1',...tests.map(t=>'world63-'+t+'.test.mjs')],
 {cwd:new URL('../',import.meta.url),env,stdio:'inherit'});
if(child.error)throw child.error;
process.exitCode=child.status??1;
