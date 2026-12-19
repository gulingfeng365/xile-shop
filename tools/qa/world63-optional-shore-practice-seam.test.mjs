import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// Usage: node tools/qa/world63-optional-shore-practice-seam.test.mjs PATCHED_MAP
const document={activeElement:null};const map=readFileSync(process.argv[2],'utf8');
const start=map.indexOf('function createShorePracticeOffer('),end=map.indexOf('const shorePracticeSpace',start);
assert.ok(start>=0&&end>start);
const createShorePracticeOffer=Function('document',map.slice(start,end)+'return createShorePracticeOffer')(document);

const who={scope:'fixture-scope',cid:'fixture-cid',generation:1};
let foot={kind:'shore',lake:121,x:1,y:2},offer=null,shown=true,space=true,writes=0,reads=0,opens=0,focused=0,mounted=null;
const run=createShorePracticeOffer({offer:()=>offer,footing:()=>{reads++;return foot},identity:()=>who,visible:()=>shown,space:()=>space,
 create:()=>({addEventListener(_,f){this.press=f},remove(){mounted=null;writes++}}),host:()=>({append(b){mounted=b;writes++}}),focusBack:()=>focused++});
for(let i=0;i<4;i++)run();
assert.equal(writes,0);assert.equal(reads,0);
offer={enabled:true,...who,lake:121,x:1,y:2,open(){opens++}};
space=false;run();assert.equal(writes,0);space=true;
foot={...foot,kind:'deep'};run();assert.equal(writes,0);foot={...foot,kind:'shore'};
run();run();assert.equal(writes,1);assert.equal(opens,0);
const button=mounted;const prior=offer;offer={...offer,cid:'other'};button.press();assert.equal(opens,0);
offer=prior;button.press();assert.equal(opens,1);document.activeElement=button;shown=false;run();
assert.equal(writes,2);assert.equal(focused,1);assert.equal(mounted,null);
console.log('7 verified traces; no production provider, HTML renderer, transaction, or network');
