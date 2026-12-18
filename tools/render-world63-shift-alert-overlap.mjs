// Node preflight, no official website, network requests or account:
// node tools/render-world63-shift-alert-overlap.mjs /path/to/exact-r134-worker.mjs > /path/to/offline-shift.html
// Open the file at 320×568; click 视角; sample shiftCase(). Click shift inside the measured rect.
// Repeat with an actual touch pointer (or browser touch emulation labeled as such), same fixture.
// Validate both ordinary ?base and candidate; open/close must not move the button/canvas.
// Keyboard: Tab in each case; same shift button and normal ordinal, not a new DOM node.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const raw=readFileSync(process.argv[2],'utf8');
const sha=x=>createHash('sha256').update(x).digest('hex');
assert.equal(sha(raw),'7192b3eebd1c511a7475a215294c252d2c6de50747202ef7362b888912536492');
const read=n=>gunzipSync(Buffer.from(new RegExp('"/'+n+'":"([A-Za-z0-9+/=]+)"').exec(raw)[1],'base64')).toString('utf8');
const base=read('city2d.css'),html=read('open-world.html'),js=read('city2d.js');
assert.match(base,/#shiftAlert\{position:absolute;top:100px;right:10px;[^\n]+z-index:4\}/);
assert.match(base,/#orbit:not\(\[hidden\]\)\{top:104px\}/);
assert.match(base,/:is\(#zoom,#orbit\)\{\s+right:12px;z-index:6/s);
assert.match(js,/if\(expanded\(\)&&!e\.target\.closest\?\.\('#viewToolsToggle,#zoom,#orbit,#eyeToggle,#mapPresentationEnter'\)\)closeViewTools\(\)/);
const candidate=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const rule=candidate.slice(candidate.indexOf('/* Keep a walking shift reminder'),candidate.indexOf('\n#world63Lake:not([hidden])',candidate.indexOf('/* Keep a walking shift reminder')));
assert.match(rule,/top:152px;left:8px;right:auto;min-width:44px;max-width:calc\(100% - 154px\)/);
assert.doesNotMatch(rule,/display:|visibility:|order:|pointer-events:|\[data-view-tools-open\]/);
// Static horizontal clearance at 320/360: W = width - 24px outer frame padding.
for(const width of [320,360]){
 const W=width-24, shiftRight=8+W-154, fullLeft=W-12-132;
 assert.equal(fullLeft-shiftRight,2);
 assert.ok(152>104+44);
}
const world=html.slice(html.indexOf('<section class="world"'),html.indexOf('<div id="orderHud"'));
assert.ok(world.includes('id="shiftAlert"')&&world.includes('id="orbit"'));
const nodes=world.slice(world.indexOf('<canvas id="game"')).replace('<button id="shiftAlert" hidden></button>','<button id="shiftAlert">离岗 0 / 30 秒 · 交接</button>');
console.log('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>R134 isolated map shift hit test</title><style>'+base+'</style><body data-world63-owner-play><div class="frame"><main><section class="world">'+nodes+'</section></main></div><script>'+[
 "if(!location.search.includes('base')){const css=document.createElement('style');css.textContent="+JSON.stringify(rule)+";document.head.append(css)}",
 "const t=(id)=>document.getElementById(id),w=t('game').parentNode,view=document.createElement('button'),full=document.createElement('button');view.id='viewToolsToggle';view.textContent='视角';t('zoom').before(view);full.id='mapPresentationEnter';full.textContent='全屏游戏';w.append(full);",
 "view.onclick=()=>w.toggleAttribute('data-view-tools-open');",
 "const events=[];document.addEventListener('pointerdown',e=>{events.push([e.pointerType,e.target.id]);if(w.hasAttribute('data-view-tools-open')&&!e.target.closest('#viewToolsToggle,#zoom,#orbit,#eyeToggle,#mapPresentationEnter'))w.removeAttribute('data-view-tools-open')},true);",
 "let shifts=0;t('shiftAlert').onclick=()=>shifts++;const rect=n=>n.getBoundingClientRect().toJSON();const hit=n=>{const r=rect(n);return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id};",
 "window.shiftCase=()=>({viewport:[innerWidth,innerHeight],coarse:matchMedia('(pointer:coarse)').matches,map:rect(w),shift:rect(t('shiftAlert')),shiftHit:hit(t('shiftAlert')),turnHit:hit(t('turnRight')),events:[...events],shifts});",
].join('\n')+'</script>');
