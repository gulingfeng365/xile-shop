import {readFileSync} from 'node:fs';import {strictEqual as eq,ok} from 'node:assert/strict';import{hash}from'./artifact.mjs';
const x=JSON.parse(readFileSync(new URL('./review/evidence/independent-original-road21-restoration-20270102.json',import.meta.url))),{digest,...r}=x.result;
eq(hash(r),digest);eq(digest,'20eccd0b2f01a198dcfb8d881d755b035f0108991d2acb1d55b8ec32da20a83a');
eq(x.actualMovement,null);eq(x.mayActivate,false);eq(r.rows.length,2);
const roads=r.rows.flatMap(q=>q.roads),gates=r.rows.flatMap(q=>q.gates);
eq(roads.length,21);eq(new Set(roads.map(q=>q.id)).size,21);ok(roads.every(q=>q.oldGeometryVerified&&!q.priorActualPass&&q.finalActualPass&&q.finalExactLaneGeometry&&q.finalExactSidewalkGeometry&&q.finalOldTurnsRetained&&q.actualFormalRoad===null));
eq(gates.length,8);ok(gates.every(g=>g.old&&g.prior&&g.final));ok(r.rows.every(q=>q.narrowRoadAfter.blocked===0&&q.actualMovement===null&&q.mayActivate===false));
console.log('PASS exact independent original 21-road and 8-gate source evidence; no formal movement');
