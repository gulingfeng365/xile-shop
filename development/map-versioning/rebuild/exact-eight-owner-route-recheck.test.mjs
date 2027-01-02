// Read-only source evidence; optional replays consume explicitly supplied exact
// current signed parent and unsigned candidate files. Never launch a game.
import {readFileSync} from 'node:fs';
import {strictEqual as eq,ok,deepStrictEqual as equal} from 'node:assert/strict';
import {hash} from './artifact.mjs';
import {reviewExactFinalEightRoutes} from './exact-eight-owner-route-recheck.mjs';
import {reviewExactNative73Shopping} from './exact-eight-owner-native-73-source-review.mjs';
const read=n=>JSON.parse(readFileSync(new URL('./review/evidence/'+n+'.json',import.meta.url)));
const e=read('eight-owner-district-narrow-route-recheck-20270102'),n=read('eight-owner-native-73-shopping-access-20270102');
eq(e.mayActivate,false);eq(n.mayActivate,false);eq(e.actualTravel,null);eq(n.actualTravel,null);
const a=e.result.rows,s=f=>a.reduce((n,x)=>n+f(x),0);
eq(a.length,8);eq(new Set(a.map(x=>x.d)).size,8);
eq(hash(a),e.result.digest);eq(e.result.digest,'ff13733f0574e8912c0d0cd84f1537e1126b4a2269b9dd1248fac9f8b2c2cfe2');
ok(a.every(x=>x.sourceOnly&&x.actualTravel===null&&x.mayActivate===false&&/^[a-f0-9]{64}$/.test(x.finalSha)));
eq(s(x=>x.oldRoad.missing),351);eq(s(x=>x.finalRoad.missing),335);eq(s(x=>x.finalRoad.blocked),21);eq(s(x=>x.finalRoad.newSolidBlocked),21);
eq(s(x=>x.underground.counts.lines),23);eq(s(x=>x.underground.counts.lineCoverClear),21);eq(s(x=>x.underground.counts.lineCoverNewlyBlocked),0);eq(s(x=>x.underground.counts.lineNewlyGateBlocked),0);
eq(s(x=>x.underground.counts.yards),144);eq(s(x=>x.underground.counts.yardGeometryClear),144);eq(s(x=>x.underground.counts.yardGateStaticClear),140);
eq(a.flatMap(x=>x.gates).length,16);ok(a.flatMap(x=>x.gates).every(g=>g.old&&!g.before&&g.after));
eq(s(x=>x.shopping.before.failed),274);eq(s(x=>x.shopping.after.failed),116);eq(s(x=>x.shopping.restored),158);eq(s(x=>x.shopping.newFails),0);
const {digest,...xlc}=e.xlcExact201;eq(hash(xlc),digest);eq(xlc.baseline201.total,201);eq(xlc.baseline201.restored,158);eq(xlc.baseline201.stillFailed,43);eq(xlc.baseline201.stillGateInvalid,0);
eq(hash(e.xlcNarrow43Locator.rows),e.xlcNarrow43Locator.digest);eq(e.xlcNarrow43Locator.rows.length,43);ok(e.xlcNarrow43Locator.rows.every(x=>x.oldPath===null&&x.newPath===null&&x.newReturn===null&&x.euclidean<=x.cap&&JSON.stringify(x.oldPoint)===JSON.stringify(x.newPoint)));
const q=n.result;eq(q.digest,'d46b1ac2c682e974ba7b1b8c18c81d0e6afd6edb2d62f672eec127119045889f');eq(hash(q.rows),q.compactDigest);eq(q.rows.length,73);eq(q.counts.oldPass,73);eq(q.counts.finalPass,73);eq(q.counts.newlyFailed,0);eq(q.counts.protectedPass,36);
for(const row of q.rows){
 ok(row.sameOwnerReceipts&&row.sourceOnly&&row.actualTravel===null&&row.old.pass&&row.candidate.pass);equal(row.old,row.candidate);
 for(const x of [row.candidate.home,row.candidate.shopping]){eq(x.both.length,2);ok(x.both.every(p=>p.valid&&p.geometryClear&&p.totalM<=800&&p.pathM>=0));}
}
if(process.argv[2]){const cfg=JSON.parse(readFileSync(process.argv[2]));eq((await reviewExactFinalEightRoutes(cfg)).digest,e.result.digest);eq((await reviewExactNative73Shopping(cfg)).digest,q.digest);}
console.log('PASS exact eight-district narrow and native-73 evidence; no official travel or map authority');
