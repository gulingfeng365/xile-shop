import assert from 'node:assert/strict';
import test from 'node:test';
import {checkScope} from './check-world63-route-scope.mjs';
const base='https://xn--fjqs1p.shop';
const routes=()=>[
 ...['/map','/map/','/city2d','/city2d/','/open-world*','/world63-assets/*','/api/world/world63/society*']
  .map(p=>({pattern:base+p,script:'xile-world63-official'})),
 {pattern:base+'/',script:'xile-home-classic63'},
 {pattern:base+'/api/world/transit*',script:'xile-transit-clock-guard'},
 {pattern:base+'/telecom*',script:'official-existing-telecom'},
 {pattern:base+'/api/elections*',script:'official-existing-election'}
];
test('separate site, old four-stop retirement, registration, phone and election route ownership',()=>assert.deepEqual(checkScope(routes()),[]));
test('a broad map or retirement rule cannot silently take critical legacy services',()=>{
 const invalid=[...routes(),{pattern:base+'/*',script:'xile-world63-official'}, {pattern:base+'/api/world/*',script:'xile-transit-clock-guard'}];
 const errors=checkScope(invalid);
 for(const p of ['/account','/api/auth/register','/telecom','/services','/elections','/api/world/clock'])
  assert.ok(errors.includes('Protected service in cutover scope: '+p));
});
test('a missing or ambiguously duplicated four-stop or map route fails validation',()=>{
 assert.match(checkScope(routes().filter(r=>!r.pattern.endsWith('/transit*'))).join(' '),/Four-stop retirement/);
 const invalid=[...routes(),{pattern:base+'/open-world*',script:'different'}];
 assert.match(checkScope(invalid).join(' '),/Missing or misdirected map route/);
 assert.notEqual(checkScope({x:1}).length,0);
});

test('only the bare homepage belongs to the classic layout worker',()=>{
 const wrong=[...routes(),{pattern:base+'/services*',script:'xile-home-classic63'}];
 assert.ok(checkScope(wrong).includes('Protected service in cutover scope: /services'));
 assert.match(checkScope(routes().filter(r=>r.pattern!==base+'/')).join(' '),/Original homepage route/);
});
