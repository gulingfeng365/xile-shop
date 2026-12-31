import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {qualityForViewport,weatherAnimationTime,lightingAt,lightingLayer} from '../site/city2d-light.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');

test('weather motion follows the 50x world timestamp at the established screen speed',()=>{
 assert.equal(weatherAnimationTime(15_000,50),300);
 assert.equal(weatherAnimationTime(15_000,25),600);
 assert.equal(weatherAnimationTime(-1,50),0);
 assert.equal(weatherAnimationTime(Number.NaN,50),0);
});

test('a paused canonical timestamp produces the same weather frame over repeated paints',()=>{
 const frozenWorldMs=18_900_000;
 const first=weatherAnimationTime(frozenWorldMs,50);
 for(let repaint=0;repaint<120;repaint++)assert.equal(weatherAnimationTime(frozenWorldMs,50),first);
});

test('viewport quality selection is deterministic and lowers work at high pixel loads',()=>{
 assert.equal(qualityForViewport(390,844,1),'high');
 assert.equal(qualityForViewport(390,844,2),'medium');
 assert.equal(qualityForViewport(1920,1080,2),'low');
 assert.equal(qualityForViewport(390,844,2),qualityForViewport(390,844,2));
});

test('lighting follows world hours and keeps weather palette shifts restrained',()=>{
 const msAtHour=hour=>(hour-8)*3_600_000;
 assert.equal(lightingAt(msAtHour(12)).phase,'day');
 assert.equal(lightingAt(msAtHour(18)).phase,'twilight');
 const night=lightingAt(msAtHour(22));
 assert.equal(night.phase,'night');
 assert.ok(night.alpha<=.045);
 assert.equal(lightingAt(msAtHour(22),'snow').phase,'night');
 assert.equal(lightingAt(Number.NaN),null);
});

test('low lighting tier skips its overlay while medium and high render one subtle pass',()=>{
 const paints=[];
 const ctx={save(){},restore(){},setTransform(){},fillRect(...args){paints.push(args)}};
 lightingLayer(ctx,22*3_600_000,'snow',390,844,2,'low');
 assert.equal(paints.length,0);
 lightingLayer(ctx,22*3_600_000,'snow',390,844,2,'medium');
 lightingLayer(ctx,22*3_600_000,'snow',390,844,2,'high');
 assert.equal(paints.length,2);
 assert.ok(paints.every(([x,y,w,h])=>x===0&&y===0&&w===390&&h===844));
});

test('map weather uses the canonical scene clock, not RAF time',async()=>{
 const source=await readFile(resolve(root,'site/city2d.js'),'utf8');
 assert.match(source,/worldMs=society\?\.sceneTime\?\.\(\)\?\?0/);
 assert.match(source,/weatherAnimationTime\(worldMs\)/);
 assert.match(source,/weatherLayer\(ctx,weather\[city\]\?\.sky,weatherAnimationTime\(worldMs\),w,h,d,quality\)/);
});
