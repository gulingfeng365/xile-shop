// node --experimental-vm-modules --test tools/r134-rail-preview-route-integrity.test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
process.env.CITY_NATIONAL='1';
const read=n=>readFileSync(new URL('../site/'+n,import.meta.url),'utf8'),mods=new Map();
function module(n){if(!mods.has(n))mods.set(n,new vm.SourceTextModule(read(n),{identifier:n}));return mods.get(n)}
async function load(n){const m=module(n);if(m.status==='unlinked')await m.link(p=>module(p.replace(/^\.\//,'').split('?')[0]));
 if(m.status==='linked')await m.evaluate();return m.namespace}
const {attachRailPurchasePreview}=await load('city2d-rail-purchase-panel.js');
const {terminals,connections}=await load('city2d-hubs.js');
const reasonCodes=['departure-unpublished','fare-unpublished','inventory-unavailable'];
const entry=(line,from,to)=>({line,from,to,entrance:{station:from,onsiteGate:'01 高铁检票口',onsiteGateIsPurchase:false,purchase:'not-open'}});
const reply=(routes,reasons=reasonCodes)=>({kind:'rail-purchase-preview',saleStatus:'not-on-sale',
 departures:[],routes,clock:{state:'current'},reasons:reasons.map(code=>({code}))});

async function show(station,data){
 const calls=[];
 class Node {
  constructor(tag){this.tagName=tag;this.ownerDocument=doc;this.children=[];this.dataset={};this.style={};this.events={};
   this.textContent='';this.open=true;this.isConnected=true;}
  addEventListener(type,fn){this.events[type]=fn}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.textContent='';this.children=items}
  setAttribute(){}
  collect(){return [this,...this.children.flatMap(x=>x.collect())]}
 }
 const doc={createElement:t=>new Node(t)},choices=new Node('div'),modal=new Node('dialog');
 const tray=attachRailPurchasePreview({choices,station,rows:[{id:'service',name:'01 高铁检票口'}],modal,current:()=>true,
  send:async(url,opts)=>{calls.push([url,opts.method]);return {ok:true,json:async()=>data}}});
 assert.ok(tray);
 tray.events.toggle();await new Promise(resolve=>setImmediate(resolve));
 const nodes=choices.collect();
 assert.equal(nodes.some(x=>x.tagName==='button'||x.tagName==='form'),false,'drawer cannot transact even for a malformed reply');
 assert.deepEqual(calls,[['/api/world/world63/society?'+new URLSearchParams({feed:'rail-purchase-preview',from:station.name}),'GET']]);
 return nodes.map(x=>x.textContent).join(' ');
}
test('G102 preview only displays its exact catalogue endpoints and the explicit missing sale prerequisites',async()=>{
 const g=connections.find(l=>l.mode==='高铁'&&l.name==='G102');
 assert.equal(g.path.length,2);
 for(const [from,to] of [g.path,g.path.slice().reverse()]){
  const station=terminals.find(t=>t.mode==='高铁'&&t.name===from);
  const good=entry('G102',from,to),bad=entry('G102',from,'云埠东站');
  const content=await show(station,reply([good,bad]));
  assert.ok(content.includes('G102 · '+from+' → '+to));
  assert.ok(!content.includes('G102 · '+from+' → 云埠东站'),'a G101 endpoint is not a G102 direction');
  assert.match(content,/未开售[\s\S]*未公布可售班次[\s\S]*未公布正式票价[\s\S]*未提供正式席位库存/);
  assert.match(content,/时钟已确认，不代表已有可售班次/);
  assert.match(content,/现场检票不是购票/);
  assert.match(await show(station,reply([bad])),/暂时无法查看班次/);
  assert.match(await show(station,reply([good],reasonCodes.slice(0,2))),/暂时无法查看班次/);
  assert.match(await show(station,{...reply([good]),departures:[{id:'synthetic not accepted'}]}),/暂时无法查看班次/);
 }
});
