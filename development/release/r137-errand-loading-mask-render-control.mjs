import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const p=JSON.parse(await readFile(process.argv[2],'utf8'));
const m=JSON.parse(await readFile(new URL('./r137-errand-loading-mask-preflight.json',import.meta.url),'utf8'));

function observeErrandMask(source,pre,post){
 const assert=(ok,label)=>{if(!ok)throw Error(label)};
 const attrs=new Set(),cssRule=(s)=>s.match(/body\[data-world63-map-loading\] :is\(([^)]+)\)\{visibility:hidden;pointer-events:none\}/)?.[1]?.split(',');
 const showing=(s,panel)=>!panel.hidden&&!(attrs.has('data-world63-map-loading')&&cssRule(s)?.includes('#errand'));
 // Only approved static selectors and local card data; no UI activations or service calls.
 const title={},body={},buttons={children:[],append(b){this.children.push(b)},replaceChildren(){this.children=[]}};
 const panel={hidden:true,children:[title,body,buttons]};
 const states=new Set();let serviceCalls=0;
 const doc={createElement:()=>({}),body:{classList:{add:x=>states.add(x),remove:x=>states.delete(x)}}};
 const original=new Function('document',
  source.industries.replace(/^export /gm,'')+'\n'+source.trades.split('\n').filter(l=>!l.startsWith('import ')).join('\n').replace(/^export /gm,'')+'\nreturn errands;'
 )(doc);
 const deny=()=>{serviceCalls++;throw Error('unexpected external service use')};
 const card=original(panel,deny,deny,deny,deny);
 assert(!showing(pre,panel)&&!showing(post,panel),'brand new empty card is visible');
 card.update({number:11,source:7,target:18,stage:'carry',ready:1000,until:180000,fee:8},1000,'district-0-0',true);
 assert(!panel.hidden&&states.has('errand')&&title.textContent.includes('粮品分拣员')&&buttons.children.length>0,'not genuinely displayed by original ordinary handler');
 const beforeNormal=showing(pre,panel),afterNormal=showing(post,panel);
 attrs.add('data-world63-map-loading');
 // The original map exits the frame here; no tick/POST/update allowed until the same view can resume.
 const beforeLocked=showing(pre,panel),afterLocked=showing(post,panel);
 assert(beforeNormal&&afterNormal&&beforeLocked&&!afterLocked,'wrong CSS scope');
 assert(!panel.hidden&&title.textContent.includes('粮品分拣员'),'mask modified original widget contents');
 attrs.delete('data-world63-map-loading');
 assert(showing(post,panel)&&serviceCalls===0,'normal renderer or transport was changed');
 return {originalOldCardVisibleDuringLock:beforeLocked,newOldCardVisibleDuringLock:afterLocked,normalUnchanged:beforeNormal&&afterNormal&&showing(post,panel),preservedDom:!panel.hidden,serviceCalls};
}
assert.equal(p.before,m.exact.before);
assert.equal(p.candidate,m.exact.candidate);
assert.deepEqual(observeErrandMask(p.sources,p.mask.before,p.mask.after),m.verification.result);
console.log(m.verification.result);
