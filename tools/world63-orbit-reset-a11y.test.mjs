// node tools/world63-orbit-reset-a11y.test.mjs [CITY2D_SOURCE]
// Source/DOM stub regression only. Not Android TalkBack or mobile browser hit tests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(process.argv[2]??new URL('../site/city2d.js',import.meta.url),'utf8');
const match=source.match(/^function labelOrbit\(\)\{[\s\S]+?^\}/m);
assert.ok(match);
const color={last:'视角回正',writes:0,textContent:'北 ↑',
 getAttribute(n){assert.equal(n,'aria-label');return this.last},
 setAttribute(n,v){assert.equal(n,'aria-label');this.last=v;this.writes++}};
const run=Function('yaw','$',match[0]+'\nlabelOrbit()');
const point=id=>{assert.equal(id,'north');return color};
for(const [tick,visual,label,count] of [[0,'北 ↑','视角回正',0],[1,'22.5°','视角回正，当前视角 22.5 度',1],[4,'90°','视角回正，当前视角 90 度',2],[4,'90°','视角回正，当前视角 90 度',2],[15,'337.5°','视角回正，当前视角 337.5 度',3],[0,'北 ↑','视角回正',4]]){
 run(tick,point);
 assert.deepEqual([color.textContent,color.last,color.writes],[visual,label,count]);
}
console.log('orbit reset: visual labels unchanged, reachable accessible label shows the current angle');
