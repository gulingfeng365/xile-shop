// Build a no-network, one-page DOM/CSS fixture. Read only the checkout.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../site/open-world.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const inset=html.match(/<section hidden id="world63Lake"[^>]*>[\s\S]*?<\/section>/);
assert.ok(inset,'official shore panel markup not found');
const lake=inset[0].replace('<section hidden ', '<section ')
 .replace('<span id="world63LakeStatus"></span>','<span id="world63LakeStatus">湖中深水 · 未确认游泳能力，建议回岸</span>');
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i,'fixture must not fetch external CSS assets');
const measure=()=>{
 const lake=document.getElementById('world63Lake');
 const shore=document.getElementById('world63LakeAssist');
 const fullscreen=document.getElementById('mapPresentationEnter');
 const world=lake.parentElement;
 const rect=e=>{const b=e.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,height:b.height}};
 const a=rect(shore),b=rect(fullscreen);
 const intersection={left:Math.max(a.left,b.left),top:Math.max(a.top,b.top),right:Math.min(a.right,b.right),bottom:Math.min(a.bottom,b.bottom)};
 const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('button')?.id??null;
 const overlap=intersection.left<intersection.right&&intersection.top<intersection.bottom;
 const x=(intersection.left+intersection.right)/2;
 const tap=overlap?hit(x,(intersection.top+intersection.bottom)/2):null;
 const lower=overlap&&a.bottom>intersection.bottom?hit(x,(a.bottom+intersection.bottom)/2):null;
 let shoreRows=0;
 for(let j=Math.ceil(a.top);j<Math.min(a.bottom,innerHeight);j++)if(hit((a.left+a.right)/2,j+.5)==='world63LakeAssist')shoreRows++;
 const coarse=matchMedia('(pointer:coarse)').matches,portrait=matchMedia('(orientation:portrait)').matches;
 const valid=coarse&&portrait&&innerWidth===320;
 const z={lake:getComputedStyle(lake).zIndex,fullscreen:getComputedStyle(fullscreen).zIndex,root:getComputedStyle(world).position,
  sameWorld:world===fullscreen.parentElement};
 const result={status:!valid?'unverified: use a 320px portrait coarse-pointer viewport':overlap&&tap==='mapPresentationEnter'&&shoreRows<44?'overlap with reduced shore hit area':'no coverage at this viewport/sample',
  viewport:[innerWidth,innerHeight],coarse,portrait,z,shore:a,fullscreen:b,intersection:overlap?intersection:null,hitInIntersection:tap,hitBelowIntersection:lower,shoreCenterHitRows:shoreRows};
 document.getElementById('fixtureResult').textContent=JSON.stringify(result,null,2);
};
process.stdout.write(`<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>离线 · 辅助回岸触点</title><style>${css}</style></head>
<body data-world63-owner-play><div class="frame"><main><section class="world" data-view-tools-open aria-label="可步行地图">
<canvas id="game" tabindex="0"></canvas>${lake}<button id="mapPresentationEnter" type="button">全屏游戏</button>
</section></main><pre id="fixtureResult"></pre></div>
<script>const read=${measure.toString()};function queue(){requestAnimationFrame(()=>requestAnimationFrame(read))}document.fonts.ready.then(queue);window.addEventListener('resize',queue);</script>
</body></html>`);
