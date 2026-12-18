import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../../site/open-world.html',import.meta.url),'utf8');
const byId=id=>html.match(new RegExp('<([a-z][a-z0-9-]*)\\b([^<>]*\\bid="'+id+'"[^<>]*)>([\\s\\S]*?)</\\1>','i'));

test('stamina is readable without an implicit live status container',()=>{
 const stamina=byId('breath');
 assert.ok(stamina);
 assert.equal(stamina[1],'div','a changing meter must not be inside an implicit live output');
 assert.match(stamina[2],/\bhidden\b/);
 assert.doesNotMatch(stamina[2],/\b(?:aria-hidden|aria-live|inert|role)\b/);
 // Keep the visible pace text and the independently named native meter.
 assert.match(stamina[3],/^\s*<span><\/span>\s*<meter min="0" max="100" aria-label="剩余耐力"><\/meter>\s*$/);
});

test('stamina changes do not silence the independent map and injury notices',()=>{
 assert.match(byId('status')?.[2]??'',/\brole="status"/);
 assert.match(html,/<span hidden data-scene-injury role="status"><\/span>/);
 assert.match(byId('npcStatus')?.[2]??'',/\brole="status"/);
 assert.match(byId('errand')?.[2]??'',/\baria-live="polite"/);
});
