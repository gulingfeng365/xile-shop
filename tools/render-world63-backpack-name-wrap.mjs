// No-network layout comparison: node tools/render-world63-backpack-name-wrap.mjs > /tmp/backpack-name-wrap.html
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const css=read('city2d.css'), html=read('open-world.html'), src=read('city2d-pocket.js');
assert.doesNotMatch(css,/@import\s|url\(\s*['"]?(?:https?:|\/\/)/i);
const inventory=html.match(/<dialog id="inventory"[^>]*>[\s\S]*?<\/dialog>/)?.[0];
const renderer=src.match(/function renderOfficialRows\(\)\{[\s\S]*?(?=\n async function useOfficial\()/)?.[0];
const shelfPlan=src.match(/shelf=document\.createElement\('div'\);shelf\.id='officialMapBackpack';[\s\S]*?(?=\n   const profile=|\n  const profile=)/)?.[0];
assert.ok(inventory&&renderer&&shelfPlan,'official bag source shape differs');
const start=()=>{
  const dialog=document.querySelector('#inventory');
  const form=dialog.querySelector(':scope > form'),heading=dialog.querySelector(':scope > h2');
  const header=document.createElement('header');header.className='inventoryHeading';form.before(header);header.append(heading,form);
  const section=dialog.querySelector(':scope > section');section.hidden=true;
  const make=(p,tag,text)=>{const e=document.createElement(tag);e.textContent=text;p.append(e);return e};
  const hits=[];
  // The renderer receives fixture-owned abstract stock, not real accounts or prices.
  let shelf,officialRows=[];
  const nutrition={kinds:{fixtureDrink:'drink'}}, refreshShelf=()=>hits.push('refresh (fixture only)');
  const officialUse={pending:()=>null,busy:()=>false},activeScope=()=>null,canConsume=()=>true;
  const useOfficial=(id,kind)=>hits.push([id,kind]);
  const useButton=(host,label,fn,disabled)=>{
    const button=make(host,'button',label);button.type='button';button.disabled=disabled;button.onclick=fn;return button;
  };
  buildShelf();
  section.before(shelf);
  dialog.showModal();
  const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right}};
  const sample=(name,wrap)=>{
    document.body.toggleAttribute('data-fixture-wrap',wrap);
    officialRows=[{id:'fixtureDrink',name,quantity:2}];renderOfficialRows();
    const li=shelf.querySelector('li'), btn=li.querySelector('button'), d=rect(dialog), r=rect(btn);
    const hit=document.elementFromPoint(r.x+r.w/2,r.y+r.h/2)?.closest('button')===btn;
    const close=dialog.querySelector('.inventoryHeading button'), c=rect(close);
    const closeHit=document.elementFromPoint(c.x+c.w/2,c.y+c.h/2)?.closest('button')===close;
    return {wrap,dialog:{client:dialog.clientWidth,scroll:dialog.scrollWidth,horizontal:dialog.scrollWidth>dialog.clientWidth+1},
      li:{client:li.clientWidth,scroll:li.scrollWidth,horizontal:li.scrollWidth>li.clientWidth+1},
      action:{id:'fixtureDrink',label:btn.textContent,w:r.w,h:r.h,hit,inDialog:r.x>=d.x&&r.right<=d.right},close:{hit:closeHit,w:c.w,h:c.h}};
  };
  const cases=[['ordinary-short','矿泉水'],['synthetic-no-break','ArchivedWarehouseStockBatch'.repeat(5)]];
  const comparisons=cases.map(([kind,n])=>({kind,old:sample(n,false),candidate:sample(n,true)}));
  // Keep the worst-case candidate on screen for an optional real pointer tap.
  sample(cases[1][1],true);
  dialog.addEventListener('close',()=>console.log('Fixture clicks only:',hits));
  console.log({method:'actual official renderer and CSS, no real products or accounts',measuredAt320:innerWidth===320&&matchMedia('(pointer:coarse)').matches,viewport:[innerWidth,innerHeight],comparisons});
};
const program=start.toString().replace('buildShelf();','doBuildShelf();').replace(/\n\};$/, '\n}');
const inject=program.replace('doBuildShelf();','\n'+shelfPlan+'\n'+renderer+'\n');
console.log('<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Backpack wrap preflight</title><style>'+css
 +'\nbody[data-fixture-wrap] #inventory #officialMapBackpack ul > li{overflow-wrap:anywhere}'
 +'</style><body data-world63-owner-play>'+inventory+'<script>('+inject+')();</script></body></html>');
