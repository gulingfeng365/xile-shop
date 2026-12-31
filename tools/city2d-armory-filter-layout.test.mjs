import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(process.env.TEST_ARMORY_CSS??new URL('../site/city2d.css',import.meta.url),'utf8');
const read=f=>readFileSync(new URL('../site/'+f,import.meta.url),'utf8');
test('catalog chips wrap without changing which tabs can show the controls',()=>{
 const filters=read('open-world.html').match(/<div id="armoryFilters"[^>]*>[\s\S]*?<\/div>/)?.[0];
 assert.match(filters,/role="group".* hidden/);
 assert.equal(filters.match(/<button /g)?.length,3);
 assert.ok(read('city2d-armory-ui.js').includes('filters.hidden=!catalogTab'));
 assert.equal(css.match(/#armoryFilters\{display:flex;flex-wrap:wrap;gap:4px\}/g)?.length,1);
 assert.ok(css.includes('#armoryFilters[hidden],#armoryControls[hidden]{display:none!important}'));
 assert.ok(css.includes('#armoryFilters button[aria-pressed=true]'));
});
test('only cards without a canvas reserve an extra line, preserving image dimensions and button height',()=>{
 assert.ok(css.includes('#armoryControls section:not(:has(canvas)){padding-top:24px}'));
 assert.ok(css.includes('#armoryControls section canvas{position:static;pointer-events:none;display:block;width:100%;height:auto;'));
 assert.ok(css.includes('#armoryControls .armory-card-actions :is(button,select){font-size:12px;min-height:40px;'));
});
