import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {gzipSync,gunzipSync} from 'node:zlib';
import {test} from 'node:test';
import {composeG10TrafficTicketStatus} from './world63-g10-traffic-ticket-compose.mjs';

const base='6e0a0b237e848dc649aadfbe34c34ccf822a2bea';
const old=execFileSync('git',['show',base+':site/city2d-traffic-desk.js'],{
 cwd:new URL('..',import.meta.url),encoding:'utf8'});
const desk=readFileSync(new URL('../site/city2d-traffic-desk.js',import.meta.url),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const gzip=s=>gzipSync(s).toString('base64');
const paths=['/city2d-traffic-desk.js','/city2d-society.js','/city2d.js','/open-world.html'];
const originals={
 [paths[0]]:old.replace("city2d-junction.js'","city2d-junction.js?v=old.42'")
  .replace("city2d-fleet.js'","city2d-fleet.js?v=prior_x-3'"),
 [paths[1]]:"import {trafficDesk} from './city2d-traffic-desk.js?v=base-22';\nconst unrelated='unchanged';",
 [paths[2]]:'import {streetDesk} from "./city2d-traffic-desk.js?v=another.1";\n'+
  "import {connect} from './city2d-society.js?v=citybase';\n// /city2d-traffic-desk.js reference is not an import",
 [paths[3]]:'<script type="module" src="/world63-assets/city2d.js?v=owner.365"></script><body data-world63-owner-play></body>',
 '/unrelated.js':'export const existing=1;'
};
function encoded(assets={}){
 return Object.fromEntries(Object.entries({...originals,...assets}).map(([p,s])=>[p,gzip(s)]));
}
function fixture(assets={}){
 return '/* unrelated Worker bytes */\nconst ASSETS='+JSON.stringify(encoded(assets))+';\n/* "/open-world.html" */';
}
function extract(bundle){
 return Object.fromEntries(Object.entries(JSON.parse(bundle.split('const ASSETS=')[1].split(';\n/*')[0]))
  .map(([p,s])=>[p,gunzipSync(Buffer.from(s,'base64')).toString()]));
}
const compose=(main,s=desk)=>composeG10TrafficTicketStatus(main,{parentSHA:sha(main),desk:s});

test('exact patch on only four assets follows both traffic desk routes and preserves all source and existing cache tags',async()=>{
 const before=fixture();
 const after=await compose(before);
 const values=extract(after.main);
 const [ticket,society,city,shell]=paths.map(p=>values[p]);
 const stamp=s=>'-g10ticket-'+sha(s).slice(0,12);
 assert.equal(ticket,desk.replace("city2d-junction.js'","city2d-junction.js?v=old.42'")
  .replace("city2d-fleet.js'","city2d-fleet.js?v=prior_x-3'"));
 assert.equal(society,originals[paths[1]].replace('base-22','base-22'+stamp(ticket)));
 assert.equal(city,originals[paths[2]].replace('another.1','another.1'+stamp(ticket)).replace('citybase','citybase'+stamp(society)));
 assert.equal(shell,originals[paths[3]].replace('owner.365','owner.365'+stamp(city)));
 assert.equal(values['/unrelated.js'],originals['/unrelated.js']);
 assert.deepEqual(after.report.assets,paths.map(p=>({path:p,before:sha(originals[p]),after:sha(values[p])})));
 assert.equal(after.report.candidateSHA,sha(after.main));
 assert.equal(after.report.rollbackSHA,sha(before));
 assert.equal(after.rollback(after.main),before);
 assert.throws(()=>after.rollback(after.main+'\n'),/changed build/);
 await assert.rejects(()=>compose(after.main),/unexpected traffic-desk source/);
 const untagged=extract((await compose(fixture({[paths[1]]:originals[paths[1]].replace('?v=base-22','')}))).main);
 assert.match(untagged[paths[1]],/\?v=release-g10ticket-[0-9a-f]{12}/);
});

test('bad source or candidate, wrong parent, duplicate packed assets, ambiguous routing and the wrong shell all fail closed',async()=>{
 const base=fixture(),inventory=encoded();
 const duplicate=base.replace('const ASSETS={','const ASSETS={'+JSON.stringify(paths[0])+':"'+inventory[paths[0]]+'",');
 await assert.rejects(()=>composeG10TrafficTicketStatus(base,{parentSHA:'not-the-active-parent',desk}),/parent digest/);
 await assert.rejects(()=>compose(base,desk+'\n'),/unreviewed ticket candidate/);
 await assert.rejects(()=>compose(fixture({[paths[0]]:originals[paths[0]]+'\n'})),/unexpected traffic-desk source/);
 await assert.rejects(()=>compose(duplicate),/duplicate encoded asset/);
 await assert.rejects(()=>compose(fixture({[paths[2]]:originals[paths[2]].split('\n')[1]})),/missing or duplicate loader reference/);
 await assert.rejects(()=>compose(fixture({[paths[1]]:originals[paths[1]]+'\n'+originals[paths[1]]})),/missing or duplicate loader reference/);
 await assert.rejects(()=>compose(fixture({[paths[3]]:originals[paths[3]].replace('data-world63-owner-play','data-world63-fixture-play')})),/wrong player shell/);
});
