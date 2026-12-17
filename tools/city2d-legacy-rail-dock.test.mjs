import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {dockLegacyRailConfirmation} from '../site/city2d-transit.js';

const box=()=>({children:[],append(v){
 if(v.parentNode)v.parentNode.children=v.parentNode.children.filter(x=>x!==v);
 this.children.push(v);v.parentNode=this;
}});
test('only the existing old-rail button moves on mobile or orientation change; it never clicks by itself',()=>{
 let called=0,change;
 const control={click(){called++},disabled:true,hidden:false};
 const desktop=box(),handheld=box(),emergency={id:'emergency'};
 desktop.append(emergency);
 const layout={matches:true,addEventListener(name,fn){assert.equal(name,'change');change=fn}};
 dockLegacyRailConfirmation(control,desktop,handheld,layout);
 assert.deepEqual(desktop.children,[emergency]);
 assert.equal(handheld.children[0],control);
 assert.equal(control.disabled,true);
 assert.equal(called,0);
 layout.matches=false;change();
 assert.deepEqual(desktop.children,[emergency,control]);
 assert.equal(handheld.children.length,0);
 layout.matches=true;change();change();
 assert.deepEqual(handheld.children,[control]);
 assert.deepEqual(desktop.children,[emergency]);
 control.click();assert.equal(called,1);
});
test('legacy mobile confirmation is below the map in existing interactions, never duplicated in formal markup',async()=>{
 const read=n=>readFile(new URL('../site/'+n,import.meta.url),'utf8');
 const [html,js,css]=await Promise.all([read('open-world.html'),read('city2d.js'),read('city2d.css')]);
 assert.match(html,/<section id="play" aria-label="步行与互动">\s*<div class="act">[^\n]+<section id="legacyRailMobile"/);
 assert.ok(html.indexOf('id="legacyRailMobile"')>html.indexOf('id="game"'));
 assert.doesNotMatch(html,/id="legacyRailClose"/);
 assert.match(css,/#legacyRailMobile:not\(:has\(> #legacyRailClose:not\(\[hidden\]\)\)\)\{display:none\}/);
 assert.match(js,/dockLegacyRailConfirmation\(legacyRailClose,\$\('orderHud'\),world63OwnerPlay\?/);
 assert.match(js,/legacyRailClose\.disabled=legacyRailBusy\|\|!legacy.ready\|\|society\?\.live\(\)!==true/);
 assert.equal((js.match(/await openTransit\.confirmLegacyRail\(/g)||[]).length,1);
});
