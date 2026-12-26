import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const js=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');

test('Find Place opens from cached catalogue and a capped local survey',()=>{
 assert.match(js,/destinationEntryCache&&destinationEntryCacheKey===stamp/);
 assert.match(js,/function fillNearbyDestinationShortcuts/);
 assert.match(js,/destinationSurveyCells\(localCell,\[\],9\)/);
 assert.match(js,/\.slice\(0,16\)/);
 assert.doesNotMatch(js,/destinationSurveyCells\(localCell,\[\],25\)/);
 assert.doesNotMatch(js,/world63OwnerPlay\?world\.at\(i\*width,originY\(j\)\):null/);
 const open=js.slice(js.indexOf('function openDestinationFinder'),js.indexOf("$('trip').onclick"));
 assert.match(open,/if\(!finder\.open\)finder\.showModal\(\)/);
 assert.ok(open.indexOf('finder.showModal()')<open.indexOf('fillNearbyDestinationShortcuts'));
 assert.match(open,/setTimeout\(\(\)=>fillNearbyDestinationShortcuts/);
});
