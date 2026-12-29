import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAccessMap,districtAccessInventory} from './xl-map-02-b-access.mjs';
import {surveyRoadShadowCandidates} from './xl-map-02-b-road-shadow.mjs';
import {renderRoadReviewSvg,renderRoadReviewGallery} from './xl-map-02-b-road-review-svg.mjs';
test('read-only actual review SVGs distinguish original route, facade candidate, shadow marking and blockage',()=>{
 const w=createAccessMap(),prior=districtAccessInventory(w),report=surveyRoadShadowCandidates(w);
 const facade=report.facades.find(r=>r.geometry),path=report.crossings.find(r=>r.status==='existing-marked-route-candidate'),paint=report.crossings.find(r=>r.geometry),blocked=report.crossings.find(r=>r.status==='blocked');
 assert(facade&&path&&paint&&blocked);
 const svgs=[facade,path,paint,blocked].map(r=>renderRoadReviewSvg(w,r));
 for(const svg of svgs){assert(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));assert(svg.includes('候选不可激活'));assert(svg.includes('原碰撞盒'));assert(!/<script|\bonload=|\bonclick=|href="/i.test(svg))}
 assert(svgs[0].includes(facade.id)&&svgs[0].includes('未证原门洞'));
 assert(svgs[1].includes('原静态路径')&&svgs[1].includes('<polyline'));
 assert(svgs[2].includes('2m')&&svgs[2].includes('完整路径未证')&&svgs[2].includes(paint.exactOriginalDoorIds[0])&&svgs[2].includes('影子候选矩形'));
 assert.equal(readFileSync(new URL('./xl-map-02-b-road-review-example.svg',import.meta.url),'utf8'),svgs[2],'pinned example equals actual generator output');
 assert(svgs[3].includes('未证实 / 阻塞')&&svgs[3].includes(blocked.reason));
 const html=renderRoadReviewGallery(w,report);
 assert.equal((html.match(/<details\b/g)??[]).length,4);assert.equal((html.match(/<svg\b/g)??[]).length,4);
 const ids=[...html.matchAll(/<title id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,new Set(ids).size);
 assert.deepEqual(districtAccessInventory(w),prior,'review rendering cannot modify original source stops');
});
