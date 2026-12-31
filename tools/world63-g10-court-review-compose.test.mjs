import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {test} from 'node:test';
import {composeG10CourtReviewFeedback} from './world63-g10-court-review-compose.mjs';

const baseRev='6e0a0b237e848dc649aadfbe34c34ccf822a2bea';
const old=execFileSync('git',['show',baseRev+':site/city2d-personal-journal.js'],{cwd:new URL('..',import.meta.url),encoding:'utf8'});
const journal=readFileSync(new URL('../site/city2d-personal-journal.js',import.meta.url),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const gzip=s=>gzipSync(s).toString('base64');
const paths=['/city2d-personal-journal.js','/city2d-society.js','/city2d.js','/open-world.html'];
const previous={
 [paths[0]]:old.replace("city2d-world-calendar.js'","city2d-world-calendar.js?v=calendar.42'"),
 [paths[1]]:"import {courtReviewGuide} from './city2d-personal-journal.js?v=journal';\n"+
   "import {trafficDesk} from './city2d-traffic-desk.js?v=release-g10ticket-123456789abc';",
 [paths[2]]:"import {connect} from './city2d-society.js?v=release-g10ticket-123456789def';\n"+
   "import {streetDesk} from './city2d-traffic-desk.js?v=release-g10ticket-123456789abc';",
 [paths[3]]:'<script type="module" src="/world63-assets/city2d.js?v=release-g10ticket-123456789012"></script><body data-world63-owner-play></body>',
 '/unrelated.js':'export const unchanged="yes";'
};
const fixture=(changes={})=>'const ASSETS='+JSON.stringify(Object.fromEntries(Object.entries({...previous,...changes})
 .map(([p,s])=>[p,gzip(s)])))+';\n/* "/open-world.html" */';
const values=bundle=>Object.fromEntries(Object.entries(JSON.parse(bundle.slice('const ASSETS='.length).split(';\n')[0]))
 .map(([p,s])=>[p,gunzipSync(Buffer.from(s,'base64')).toString()]));
const compose=(main,s=journal)=>composeG10CourtReviewFeedback(main,{parentSHA:sha(main),journal:s});

test('exactly four assets change and the sibling traffic-ticket upgrade is preserved intact',async()=>{
 const source=fixture(),results=await compose(source),after=values(results.main);
 const stamp=s=>'-g10court-'+sha(s).slice(0,12);
 const [j,s,c,h]=paths.map(p=>after[p]);
 assert.equal(j,journal.replace("city2d-world-calendar.js'","city2d-world-calendar.js?v=calendar.42'"));
 assert.equal(s,previous[paths[1]].replace('v=journal','v=journal'+stamp(j)));
 assert.equal(c,previous[paths[2]].replace('g10ticket-123456789def','g10ticket-123456789def'+stamp(s)));
 assert.equal(h,previous[paths[3]].replace('g10ticket-123456789012','g10ticket-123456789012'+stamp(c)));
 assert.equal(after['/unrelated.js'],previous['/unrelated.js']);
 assert.deepEqual(results.report.assets,paths.map(p=>({path:p,before:sha(previous[p]),after:sha(after[p])})));
 assert.equal(results.report.candidateSHA,sha(results.main));
 assert.equal(results.report.rollbackSHA,sha(source));
 assert.equal(results.rollback(results.main),source);
 assert.throws(()=>results.rollback(results.main+'\n'),/changed build/);
 await assert.rejects(()=>compose(results.main),/unexpected personal-journal source/);
});
test('the known candidate, exact parent, source, unique dependency, encoded slots and correct owner shell are required',async()=>{
 const source=fixture();
 await assert.rejects(()=>composeG10CourtReviewFeedback(source,{parentSHA:'wrong',journal}),/parent digest/);
 await assert.rejects(()=>compose(source,journal+'\n'),/unreviewed journal candidate/);
 await assert.rejects(()=>compose(fixture({[paths[0]]:previous[paths[0]]+'\n'})),/unexpected personal-journal source/);
 await assert.rejects(()=>compose(source.replace('const ASSETS={','const ASSETS={'+JSON.stringify(paths[0])+':"'+gzip(previous[paths[0]])+'",')),/duplicate encoded asset/);
 await assert.rejects(()=>compose(fixture({[paths[1]]:previous[paths[1]]+'\n'+previous[paths[1]]})),/missing or duplicate loader reference/);
 await assert.rejects(()=>compose(fixture({[paths[2]]:previous[paths[2]].split('\n')[1]})),/missing or duplicate loader reference/);
 await assert.rejects(()=>compose(fixture({[paths[3]]:previous[paths[3]].replace('data-world63-owner-play','data-world63-fixture-play')})),/wrong player shell/);
});
