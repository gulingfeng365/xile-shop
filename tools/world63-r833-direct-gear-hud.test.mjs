import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=(name)=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const pocketSource=read('city2d-pocket.js'),hudSource=read('city2d-map-hud.js'),cssSource=read('city2d.css'),shellSource=read('open-world.html');
const hud=await import('data:text/javascript;base64,'+Buffer.from(hudSource).toString('base64'));
const once=(s,start,end)=>{const i=s.indexOf(start),j=end?s.indexOf(end,i+start.length):s.length;assert.ok(i>=0&&j>i&&s.indexOf(start,i+1)<0);return s.slice(i,j)};
const trueAttr=(value)=>({hasAttribute:name=>name==='data-world63-owner-play'?value:name==='data-world63-auth-readonly'?!value:false});
function fixture({official=true,readonly=false}={}){
 const log=[],equipment={hidden:true},pocket={},sheet={open:false,scrollTop:9,showModal(){assert.ok(!this.open);this.open=true;log.push('show existing sheet')}};
 const dialog={querySelector(){return{}},showModal(){log.push('legacy sheet')}};
 const owned={querySelector(q){assert.equal(q,'[data-armory-tab="owned"]');return{click:()=>log.push('owned')}}};
 const tabs={querySelector(q){assert.match(q,/^\[data-kit-tab="(?:armor|pocket)"\]$/);return{click:()=>log.push(q.includes('armor')?'armor':'pocket')}}};
 const impl=once(pocketSource,' const equipmentShortcut=byId(\'equipmentShortcut\');',' for(const [item,name,hint] of [...items');
 Function('byId','official','document','clear','sheet','bagView','refreshOwnerEquipment','open','supplies','dialog','intro',impl)(
  id=>({'equipmentShortcut':equipment,armoryTabs:owned,kitCategoryTabs:tabs}[id]),official,{body:{hasAttribute:name=>readonly&&name==='data-world63-auth-readonly'}},
  ()=>log.push('clear input'),sheet,{open:()=>log.push('scoped bag read')},async()=>log.push('existing equipment refresh'),pocket,()=>log.push('legacy supplies'),dialog,{});
 return {log,equipment,pocket,sheet};
}
const compactInstaller=Function(once(pocketSource,'export function installCompactMapTools','').replace('export function','function')+'\nreturn installCompactMapTools')();
function toolFixture({direct,official=true}){
 const attrs=new Set(),events={},toggle={hidden:false,aria:'true',setAttribute(k,v){assert.equal(k,'aria-expanded');this.aria=v},addEventListener(k,fn){events[k]=fn}};
 const tools={querySelector(q){return direct&&q==='#equipmentShortcut'?{}:null},addEventListener(){},contains(){return false}};
 const doc={body:trueAttr(official),addEventListener(){}};
 const view={ownerDocument:doc,hasAttribute(k){return attrs.has(k)},toggleAttribute(k,v){if(v)attrs.add(k);else attrs.delete(k)}};
 compactInstaller(view,tools,toggle,null);return{attrs,events,toggle};
}
const vp=(w,h)=>{const attrs=new Set(),vars=new Map(),world={dataset:{},style:{setProperty(k,v){vars.set(k,v)},removeProperty(k){vars.delete(k)}},toggleAttribute(k,v){if(v)attrs.add(k);else attrs.delete(k)},getBoundingClientRect(){return{width:w,height:h}}},stick={dataset:{},style:{setProperty(){}},getBoundingClientRect(){const sz=Number.parseFloat(vars.get('--stick-pad')??vars.get('--pad')??'72px');return{width:sz,height:sz}}};return{world,stick,vars,attrs,doc:{fullscreenElement:null},frame:{hasAttribute:()=>false}}};
test('actual module source parses; direct equipment and backpack share existing owned scope view without mutation',()=>{
 new vm.SourceTextModule(pocketSource);new vm.SourceTextModule(hudSource);
 const f=fixture();assert.equal(f.equipment.hidden,false);f.equipment.onclick();
 assert.deepEqual(f.log,['clear input','owned','armor','show existing sheet','scoped bag read','existing equipment refresh']);f.log.length=0;
 f.pocket.onclick();assert.deepEqual(f.log,['clear input','owned','pocket','scoped bag read','existing equipment refresh']);
});
test('read-only and legacy sessions do not acquire equipment shortcut or extra permissions',()=>{
 const r=fixture({readonly:true});assert.equal(r.equipment.hidden,true);assert.equal(r.equipment.onclick,undefined);
 const f=fixture({official:false});assert.equal(f.equipment.hidden,true);f.pocket.onclick();
 assert.deepEqual(f.log,['clear input','legacy supplies','legacy sheet']);
});
test('direct official tool row does not collapse item entry; old shell keeps disclosure',()=>{
 const d=toolFixture({direct:true});assert.equal(d.toggle.hidden,true);assert.equal(d.toggle.aria,'false');assert.equal(d.events.click,undefined);
 const old=toolFixture({direct:false});assert.equal(old.toggle.hidden,false);old.events.click();assert.equal(old.attrs.has('data-map-tools-open'),true);old.events.click();assert.equal(old.attrs.has('data-map-tools-open'),false);
});
test('normal viewport ring uses actual map dimensions and neutral pointer geometry; fullscreen still uses existing expanded pad',()=>{
 const examples=[[1363,700,false,120],[390,620,true,103],[320,310,true,96],[844,260,true,120],[568,180,true,72],[568,84,true,72],[568,52,true,44]];
 for(const [w,h,compact,want]of examples){const f=vp(w,h);let r=hud.syncStickViewport({...f,win:{},compact});assert.equal(r.expanded,false);assert.equal(r.pad,want);assert.equal(f.vars.get('--stick-pad'),want+'px');assert.equal(f.stick.dataset.radius,String(want/2));const bottom=Math.min(compact?63:18,Math.max(4,h-want-4));assert.ok(bottom>=4&&bottom+want<=h-4,'ring must fit inside actual world box');
 assert.deepEqual(hud.stickFromDelta(0,0,r.geometry),{x:0,y:0,knobX:0,knobY:0,length:0});const edge=hud.stickFromDelta(r.geometry.maxTravel,0,r.geometry);assert.equal(edge.x,1);assert.equal(edge.y,0);assert.ok(edge.knobX<=r.geometry.radius*.5);
 f.doc.fullscreenElement=f.world;r=hud.syncStickViewport({...f,win:{},compact});assert.equal(r.expanded,true);assert.equal(f.vars.has('--stick-pad'),false);assert.equal(r.pad,hud.fullscreenStickPad({viewportWidth:w,viewportHeight:h,compact}));assert.equal(f.stick.dataset.radius,String(r.pad/2));
 f.doc.fullscreenElement=null;r=hud.syncStickViewport({...f,win:{},compact});assert.equal(r.expanded,false);assert.equal(r.pad,want)}
});
test('actual shell and stylesheet retain old condition/controls and new direct readable shortcuts',()=>{
 for(const id of ['pocket','equipmentShortcut','armoryOpen','stick','world63Condition','bearing','task','mapToolsToggle','world63PhoneLink','npcOpen','headlamp','reverse'])assert.equal((shellSource.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
 for(const k of ['health','shield','protection'])assert.match(shellSource,new RegExp('data-vital="'+k+'"'));
 assert.match(shellSource,/id="equipmentShortcut"[^>]*aria-controls="armory"[^>]*hidden/);
 assert.match(cssSource,/#tools:has\(#equipmentShortcut\) #pocket:not\(\[hidden\]\)\{display:inline-flex/);
 assert.match(cssSource,/#tools #equipmentShortcut:not\(\[hidden\]\)\{[^}]*min-width:44px;min-height:44px/);
 assert.match(cssSource,/#world63Condition meter\{width:54px;height:9px\}/);
 assert.match(cssSource,/#world63Condition \[data-vital-value\]\{min-width:5ch\}/);
 assert.ok(cssSource.includes("body[data-world63-owner-play] .world:not([data-stick-expanded]) #stick{width:var(--stick-pad,var(--pad));height:var(--stick-pad,var(--pad));bottom:min(var(--base),max(4px,calc(100% - var(--stick-pad,var(--pad)) - 4px)))}"),'exact normal-world stick vertical safe clamp');
 assert.match(cssSource,/body\[data-world63-auth-readonly\] #equipmentShortcut\{display:none!important\}/);
 // Browser layout and interaction are separate official acceptance.
});