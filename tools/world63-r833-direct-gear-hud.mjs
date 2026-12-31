// Read-only exact production R833 direct equipment/HUD correction.
// No new authorization, equipment action, map geometry, road or deployment.
import {createHash} from 'node:crypto';
const VERSION_SUFFIX='-g10-direct-gear-hud-v1';
export const R833_DIRECT_GEAR_HUD_PINS=Object.freeze({
  "before": "0d2f79b637b2896d848279dec72312b1b1c717485af8cc8128a2531d8f732e6e",
  "after": "63b7578f40e7b47be7b1a506a660cd936166beb80922386ac49c03058a2c5dc1",
  "assets": [
    {
      "name": "/city2d-pocket.js",
      "before": "30e1c8a9fc69d4ef4d6797ba3040cea1c06a11b00f223127a392f66f021ba82f",
      "after": "9bf89698b076ea34fd0e2dbb98c821ed7041b18d6909be0e0911eb11c4b956e9"
    },
    {
      "name": "/city2d-map-hud.js",
      "before": "dad95b0923220adb33801a14cda4486bf88706784fc4e89bc11eb4755025bf7f",
      "after": "61fc03204bb06ba8dfdfa6b14242de49db8dad3356da50324e57f2dc519de18f"
    },
    {
      "name": "/city2d.css",
      "before": "f3351f4c236db2c00c6c8c1223df6d9641b9eac0af13f1fab41b85acd46afb3e",
      "after": "68810d5ba3f9c0989d0e375c742b95a0dc6dfd6800718d4d077594c43328e6bb"
    },
    {
      "name": "/open-world.html",
      "before": "d500c62d40bc2e5da97ed96f566c7e0b37034b6c3bc41fe3dea5e3ee06056b06",
      "after": "2513717d10fa6536087712cd37a20a935ec1a4f4a0d676aa547f3a31bea520ce"
    },
    {
      "name": "/city2d.js",
      "before": "bad0f14c39f733ee3bf53f3966baeaea5a03a4d192a0e2293076bd8e16de95a4",
      "after": "45e4d075b45d964db0159dfc39f8d16baba6dbc70b07111452564ba8fe516d8c"
    }
  ],
  "modules": 37
});
export const UI_OPS=Object.freeze({
  "/city2d-pocket.js": [
    [
      " open.onclick=()=>{\n  clear();\n  if(official){\n   const pocketTab=byId('kitCategoryTabs')?.querySelector('[data-kit-tab=\"pocket\"]');\n   pocketTab?.click();\n   if(!sheet.open)sheet.showModal();\n   sheet.scrollTop=0;bagView.open();void refreshOwnerEquipment();return\n  }\n  supplies(dialog);intro.textContent='装备后按 J，或用屏幕右侧的操作盘。';dialog.showModal()\n };",
      " // Both direct shortcuts read the same existing scoped private backpack.\n // The owned-items tab is restored before selecting its category, including\n // after a user previously viewed the catalog; neither shortcut equips items.\n const equipmentShortcut=byId('equipmentShortcut');\n function openOfficialBag(category='pocket'){\n  clear();\n  byId('armoryTabs')?.querySelector('[data-armory-tab=\"owned\"]')?.click();\n  byId('kitCategoryTabs')?.querySelector('[data-kit-tab=\"'+category+'\"]')?.click();\n  if(!sheet.open)sheet.showModal();\n  sheet.scrollTop=0;bagView.open();void refreshOwnerEquipment();\n }\n if(official&&equipmentShortcut&&!document.body.hasAttribute('data-world63-auth-readonly')){\n  equipmentShortcut.hidden=false;\n  equipmentShortcut.onclick=()=>openOfficialBag('armor');\n }\n open.onclick=()=>{\n  if(official){openOfficialBag();return}\n  clear();supplies(dialog);intro.textContent='装备后按 J，或用屏幕右侧的操作盘。';dialog.showModal()\n };"
    ],
    [
      " toggle.addEventListener('click',()=>set(!expanded()));",
      " // New official shell has two direct item shortcuts, so the old disclosure\n // has no remaining content. Keep the legacy shell behavior unchanged.\n if(tools.querySelector?.('#equipmentShortcut')&&doc.body?.hasAttribute('data-world63-owner-play')){\n  set(false);toggle.hidden=true;return;\n }\n toggle.addEventListener('click',()=>set(!expanded()));"
    ]
  ],
  "/city2d-map-hud.js": [
    [
      "export function isExpandedViewport({doc, world, frame} = {}) {",
      "// Size only the normal-view left stick. The existing paired fullscreen pad\n// and right-side controls retain their own geometry; short landscape maps\n// must not force a large circle over the top HUD or the bottom tool row.\nexport function normalStickPad({viewportWidth = 0, viewportHeight = 0, compact = false} = {}) {\n const width=Math.max(1,Number(viewportWidth)||0),height=Math.max(1,Number(viewportHeight)||0);\n const preferred=Math.min(120,Math.max(compact?96:106,width*.265));\n const sideCap=Math.max(72,(width-112)/2);\n const heightCap=Math.max(72,height-(compact?116:92));\n return Math.round(Math.min(preferred,sideCap,heightCap));\n}\n\nexport function isExpandedViewport({doc, world, frame} = {}) {"
    ],
    [
      " if (expanded) {\n  const box = viewportBox(win, world);\n  const pad = fullscreenStickPad({viewportWidth: box.width, viewportHeight: box.height, compact});\n  world.style?.setProperty?.('--pad', pad + 'px');\n  world.dataset && (world.dataset.stickPad = String(pad));\n } else {\n  world.style?.removeProperty?.('--pad');\n  if (world.dataset) delete world.dataset.stickPad;\n }",
      " const box = viewportBox(win, world);\n if (expanded) {\n  const pad = fullscreenStickPad({viewportWidth: box.width, viewportHeight: box.height, compact});\n  world.style?.removeProperty?.('--stick-pad');\n  world.style?.setProperty?.('--pad', pad + 'px');\n  world.dataset && (world.dataset.stickPad = String(pad));\n } else {\n  world.style?.removeProperty?.('--pad');\n  const pad=normalStickPad({viewportWidth:box.width,viewportHeight:box.height,compact});\n  world.style?.setProperty?.('--stick-pad',pad+'px');\n  if (world.dataset) world.dataset.stickPad=String(pad);\n }"
    ]
  ],
  "/city2d.css": [
    [
      "body[data-world63-owner-play] :is(#world63NpcLink,#npcOpen)[hidden]{display:none!important}",
      "body[data-world63-owner-play] :is(#world63NpcLink,#npcOpen)[hidden]{display:none!important}\n\n/* G10 direct equipment access and compact status: retain all actual data and\n   role gates, separate normal left stick from the paired/fullscreen pad. */\nbody[data-world63-owner-play] #tools:has(#equipmentShortcut) #mapToolsToggle{display:none}\nbody[data-world63-owner-play] .world:not([data-map-tools-open]) #tools:has(#equipmentShortcut) #pocket:not([hidden]){display:inline-flex;align-items:center;justify-content:center}\nbody[data-world63-owner-play] #tools #equipmentShortcut:not([hidden]){display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;flex:0 0 auto}\nbody[data-world63-owner-play] #equipmentShortcut[hidden],body[data-world63-auth-readonly] #equipmentShortcut{display:none!important}\nbody[data-world63-owner-play] .world:not([data-stick-expanded]) #stick{width:var(--stick-pad,var(--pad));height:var(--stick-pad,var(--pad))}\nbody[data-world63-owner-play] .world:not([data-stick-expanded]) #lever{bottom:calc(var(--base) + var(--stick-pad,var(--pad)) + 9px)}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying) .pin{\n top:6px;left:8px;max-width:min(56%,240px);padding:3px 7px;min-height:27px;line-height:17px;font-size:12px;gap:5px;border-radius:10px\n}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying) #world63Condition:not([hidden]){\n top:38px;left:8px;min-width:0;padding:3px 6px;font-size:11px;line-height:13px;border-radius:7px\n}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying) #world63Condition label:not([hidden]){gap:3px;min-height:13px}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying) #world63Condition meter{width:54px;height:9px}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying) #world63Condition [data-vital-value]{min-width:5ch}\n/* Task and walking cancel are still reachable. When one is visible, keep\n   the three exact condition values beneath it instead of overlapping. */\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying):has(>#task:not([hidden])) #world63Condition:not([hidden]){top:102px}\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying):has(>#bearing[data-walking]:not([hidden])) #world63Condition:not([hidden]){top:56px}\n@media(max-width:680px),(orientation:landscape) and (max-height:500px){\n body[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying):has(>#bearing:not([hidden]):not([data-walking])) #world63Condition:not([hidden]){top:101px}\n body[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying):has(>#bearing[data-walking]:not([hidden])) #world63Condition:not([hidden]){top:56px}\n}\n\n/* At very short landscape heights, shift existing condition values just to\n   the right of the stick instead of shrinking the ring or hiding values. */\n@media (orientation:landscape) and (max-height:320px){\n body[data-world63-owner-play] .world:not([data-stick-expanded]):not(.eye-level):not(.onHighway):not(.flying) #world63Condition:not([hidden]){\n  left:calc(var(--inset) + var(--stick-pad,var(--pad)) + 8px)\n }\n}\n/* A real task card has priority over the walking layout if both are active. */\nbody[data-world63-owner-play] .world:not(.eye-level):not(.onHighway):not(.flying):has(>#task:not([hidden])) #world63Condition:not([hidden]){top:102px}\n"
    ]
  ],
  "/open-world.html": [
    [
      "<button id=\"pocket\" hidden>背包</button><button id=\"armoryOpen\" hidden>装备</button>",
      "<button id=\"pocket\" type=\"button\" hidden>背包</button><button id=\"equipmentShortcut\" type=\"button\" aria-label=\"打开我的装备\" aria-haspopup=\"dialog\" aria-controls=\"armory\" hidden>装备</button><button id=\"armoryOpen\" hidden>装备</button>"
    ]
  ],
  "/city2d.js": [
    [
      "点工具打开背包",
      "点背包或装备"
    ]
  ]
});
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const one=(s,a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw Error('missing/nonunique UI anchor');return s.slice(0,i)+b+s.slice(i+a.length)};
const packedMap=x=>Object.fromEntries([...x.matchAll(/"([^"]+)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(a=>[a[1],a[2]]));
export function transformDirectGearAsset(name,original){
 const ops=UI_OPS[name]?.map(pair=>[...pair]);if(!ops)throw Error('unsupported UI asset');
 const cachePatterns=name==='/city2d.js'?[/\.\/city2d-pocket\.js\?v=[^']+/g,/\.\/city2d-map-hud\.js\?v=[^']+/g]:name==='/open-world.html'?[/href="\/world63-assets\/city2d\.css\?v=[^"]+/g,/src="\/world63-assets\/city2d\.js\?v=[^"]+/g]:[];
 for(const pattern of cachePatterns){const found=original.match(pattern);if(found?.length!==1||found[0].includes(VERSION_SUFFIX))throw Error('unexpected unique UI cache reference');ops.push([found[0],found[0]+VERSION_SUFFIX])}
 const next=ops.reduce((v,[a,b])=>one(v,a,b),original);
 if(ops.slice().reverse().reduce((v,[a,b])=>one(v,b,a),next)!==original)throw Error('UI raw inverse mismatch');
 return {next,ops};
}
export async function composeDirectGearHud(modules,{expected=R833_DIRECT_GEAR_HUD_PINS}={}){
 const oldMain=modules['worker.js'],names=Object.keys(UI_OPS),a0=packedMap(oldMain),pins=Object.fromEntries(expected.assets.map(a=>[a.name,a.before]));
 if(hash(oldMain)!==expected.before||Object.keys(modules).length!==expected.modules||Object.keys(a0).length!==266)throw Error('exact UI parent or asset count mismatch');
 let main=oldMain;const changes=[];
 for(const name of names){const packed=a0[name];if(!packed)throw Error('asset missing');
  const raw=new TextDecoder().decode(await new Response(new Blob([Buffer.from(packed,'base64')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(hash(raw)!==pins[name])throw Error('asset pin mismatch '+name);
  const {next}=transformDirectGearAsset(name,raw),gz=new Uint8Array(await new Response(new Blob([new TextEncoder().encode(next)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()),newPacked=Buffer.from(gz).toString('base64');
  main=one(main,JSON.stringify(packed),JSON.stringify(newPacked));changes.push({name,before:hash(raw),after:hash(next),oldPacked:packed,newPacked});
 }
 let inverse=main;for(const a of changes.slice().reverse())inverse=one(inverse,JSON.stringify(a.newPacked),JSON.stringify(a.oldPacked));
 const a1=packedMap(main),diff=Object.keys(a0).filter(n=>a0[n]!==a1[n]).sort(),assets=changes.map(({name,before,after})=>({name,before,after}));
 if(inverse!==oldMain||Object.keys(a1).length!==266||JSON.stringify(diff)!==JSON.stringify([...names].sort())||JSON.stringify(assets)!==JSON.stringify(expected.assets))throw Error('whole inverse/asset pin mismatch');
 const after=hash(main);if(after!==expected.after)throw Error('CF gzip output differs; explicitly repin exact candidate before release');
 return {modules:{...modules,'worker.js':main},proof:{before:expected.before,after,assets,modules:expected.modules,otherModulesUnchanged:expected.modules-1,assetsTotal:266,untouchedAssets:261,inverse:true,noWrite:true}};
}
