import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const range=readFileSync(new URL('../../../site/range.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../../../site/range.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../../../site/range.html',import.meta.url),'utf8');

assert.match(range,/function fireEffect\(gearId='',useRound=false\)/);
assert.match(range,/matchMedia\('\(prefers-reduced-motion: reduce\)'\)/);
assert.match(range,/range-muzzle-flash/);
assert.match(range,/range-muzzle-smoke/);
assert.match(range,/range-shell-casing/);
assert.match(range,/const casing=useRound\?/);
assert.match(range,/setTimeout\(\(\)=>\[flash,smoke,casing\]\.forEach\(remove\),170\)/);
assert.match(range,/fx\.onfinish=fx\.oncancel=\(\)=>remove\(flash\)/);
assert.match(range,/sm\.onfinish=sm\.oncancel=\(\)=>remove\(smoke\)/);
assert.match(range,/shell\.onfinish=shell\.oncancel=\(\)=>remove\(casing\)/);
const spendGuard=range.indexOf("if(!out.ok){pending=false;delete button.dataset.pending;paintStock();say(out.error);return;}");
const effectCall=range.lastIndexOf('fireEffect(gearId,useRound);');
assert.ok(spendGuard>=0&&effectCall>spendGuard,'effects must start after a successful training-round spend');
assert.match(css,/\.range-muzzle-flash/);
assert.match(css,/\.range-muzzle-smoke/);
assert.match(css,/\.range-shell-casing/);
assert.match(html,/<div class="range-effects" id="range-effects" aria-hidden="true"><\/div>/);

console.log('range firing effects source and cleanup contract passed');
