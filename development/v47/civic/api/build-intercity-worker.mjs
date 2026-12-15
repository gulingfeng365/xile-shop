// Build the route-only release. Production needs only these three modules; no service bindings.
import {mkdir, copyFile, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const local = name => fileURLToPath(new URL(name,import.meta.url));
const out = resolve(process.argv[2] ?? '/tmp/xile-intercity-worker');
await mkdir(out,{recursive:true});
await copyFile(local('./intercity-http.mjs'),join(out,'intercity-http.mjs'));
await copyFile(local('../../../../site/intercity-plan/planner.mjs'),join(out,'planner.mjs'));
const seatlessCatalog = JSON.parse(await readFile(local('../../../../site/intercity-plan/catalog-v0.2.json'),'utf8'));
await writeFile(join(out,'worker.mjs'),`import {createIntercityPlanner} from './planner.mjs';
import {createIntercityHttp} from './intercity-http.mjs';
const catalog = ${JSON.stringify(seatlessCatalog)};
let inFlight;
const fetch = createIntercityHttp({getPlanner:()=>inFlight ??= createIntercityPlanner(catalog).catch(error=>{
  inFlight=undefined;
  throw error;
})});
export default {fetch};
`);
