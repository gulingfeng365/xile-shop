import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {runInNewContext} from 'node:vm';
import {anchors,composeCampusRevocation,reverseCampusRevocation} from './compose-world63-g10-campus-session-revocation.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const panel=readFileSync(new URL('../development/society/world63-academic-six-campus-panel.mjs',import.meta.url),'utf8').replace('export function','function');
const expected=process.env.XILE_R833_SOCIETY_SHA256;
const host=process.env.XILE_R833_SOCIETY_FILE?readFileSync(process.env.XILE_R833_SOCIETY_FILE,'utf8'):null;
test('actual R833 host pinned reversible two additions, no shared host replacement',()=>{
 assert(host&&expected,'supply verified live R833 society asset');const p=composeCampusRevocation(host,expected);
 assert.equal(p.output.length-host.length,2*'clearCampusVocational();'.length);assert.equal(reverseCampusRevocation(p.output,p.after,p.before),host);assert.throws(()=>composeCampusRevocation(host,'0'.repeat(64)));assert.throws(()=>composeCampusRevocation(p.output,p.after));
 console.log(JSON.stringify({before:p.before,after:p.after,additions:2}));
});
test('actual two rejection snippets dispose old live panel POST and prevent delayed stale revival',async()=>{
 const p=composeCampusRevocation(host,expected);
 const clear=host.match(/function clearCampusVocational\(\)\{[^\n]+\}/)[0];
 for(const snippet of anchors.map(a=>a.replace('sessionRejected=true;','sessionRejected=true;clearCampusVocational();'))){
  assert.equal(p.output.split(snippet).length,2);
  let resolve,seen=[];const doc=new EventTarget(),win=new EventTarget(),dialog=new EventTarget();
  class El{constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.isConnected=true}setAttribute(){}append(...x){this.children.push(...x)}replaceChildren(...x){this.children=x}closest(){return dialog}remove(){this.isConnected=false}}
  doc.createElement=tag=>new El(tag);doc.hidden=false;doc.querySelector=()=>true;const container=new El('div');
  const fetch=(url,init)=>{seen.push({url,init});return new Promise(r=>{resolve=r})};
  const mount=runInNewContext(panel+'\nmountVocationalCampusPanel',{document:doc,window:win,fetch,AbortController,crypto});let rejected=false,panelHandle=mount(container,{isActive:()=>!rejected});
  const ready={ok:true,formal:false,scope:'isolated-nonplayer-v1',title:'职业实训',minutes:30,phase:'open',intervals:0,paid:0,school:100,next:'teacher-start',graded:null};
  resolve(Response.json({pilot:ready}));await new Promise(r=>setImmediate(r));const old=panelHandle.root.children.find(x=>x.tag==='button');assert(old);old.onclick();assert.equal(seen[1].init.method,'POST');
  const late=resolve;
  // Exact actual host clear function + patched source anchor with test-only
  // stand-ins for other legitimate host revocation side effects.
  const vm={sessionRejected:false,campusVocationalPanel:panelHandle,campusVocationalTarget:container,campusVocationalLoading:null,workforceCapacityReadState:{clear(){}},ownerLease:{revoke(){}},observePersonalScope(){}};
  runInNewContext(clear+'\n'+snippet,vm);rejected=true;assert(vm.sessionRejected);assert.equal(vm.campusVocationalPanel,null);assert(seen[1].init.signal.aborted);
  rejected=false;late(Response.json({pilot:ready}));await new Promise(r=>setImmediate(r));old.onclick();assert.equal(seen.length,2);assert.equal(panelHandle.root.isConnected,false);assert.equal(panelHandle.root.children.length,0);
 }
});
