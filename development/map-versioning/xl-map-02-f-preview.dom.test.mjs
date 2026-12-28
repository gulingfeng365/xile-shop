// Node VM interaction regression when browser is unavailable; not rendering QA.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {previewData,renderQinglanInteractive} from './xl-map-02-f-preview.mjs';
class Element{
 constructor(tag){this.tag=tag;this.attrs=new Map();this.children=[];this.listeners={};this.textContent='';this.checked=true;this.value='';}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 getAttribute(k){return this.attrs.get(k);}
 append(...n){this.children.push(...n);if(this.tag==='select'&&!this.value&&n.length)this.value=n[0].value;}
 replaceChildren(...n){this.children=n;}
 addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
 emit(k,opts={}){for(const f of this.listeners[k]??[])f({preventDefault(){},...opts});}
 all(k){return this.children.flatMap(n=>[...(n.attrs.has(k)?[n]:[]),...n.all(k)]);}
}
test('generated inline script executes six districts, keyboard door details and layer resets in VM DOM',()=>{
 const data=previewData();
 data.districts[0].pinnedVisualLayer={visible:false,revision:2,digest:'synthetic-off-ui-regression'};
 data.districts[1].pinnedVisualLayer={visible:true,revision:3,digest:'synthetic-color-ui-regression'};
 data.districts[1].pavingColor='#517d65';
 const markup=renderQinglanInteractive(data);
 const ids=new Map([...markup.matchAll(/<([a-z0-9]+)\b[^>]*id="([^"]+)"/g)].map(([,tag,id])=>[id,new Element(tag)]));
 ids.get('preview-data').textContent=markup.match(/<script id="preview-data" type="application\/json">([\s\S]*?)<\/script>/)[1];
 const script=markup.match(/<script>([\s\S]*?)<\/script>/)[1];
 const get=id=>ids.get(id),document={getElementById:get,querySelector:s=>get(s.slice(1)),createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t)};
 vm.runInNewContext(script,{document},{timeout:5000});
 assert.equal(get('district').children.length,6);
 assert.equal(get('overview').all('data-overview-district').length,6);
 assert.equal(get('overview').all('data-overview-block').length,54);
 assert.equal(get('overview').all('data-model-centre').length,436);
 assert.equal(get('overview').all('data-planned-route').length,33);
 assert.equal(get('overview').all('data-water').length,2);
 get('overview').all('data-overview-district')[5].emit('click');
 assert.equal(get('district').value,data.districts[5].id);
 for(const [id,attr] of [['overview-settlements','data-model-centre'],['overview-routes','data-planned-route'],['overview-water','data-water']]){
  get(id).checked=false;get(id).emit('change');assert.equal(get('overview').all(attr).length,0);
 }
 get('reset').emit('click');assert.equal(get('overview').all('data-model-centre').length,436);
 for(const d of data.districts){
  get('district').value=d.id;get('district').emit('change');
  assert.ok(get('district-name').textContent.includes(d.name));
  assert.equal(get('source').all('data-block').length,9);
  const geometry=n=>n.all('data-block').map(q=>[q.getAttribute('data-block'),q.getAttribute('x'),q.getAttribute('y')]);
  assert.deepEqual(geometry(get('source')),geometry(get('candidate')));
  assert.equal(get('candidate').all('data-door').length,d.originalBlocks.flatMap(b=>b.geometry.lots).length);
  assert.equal(get('candidate').all('data-paving').length,d.pinnedVisualLayer?.visible===false?0:d.streetscape.blocks.flatMap(b=>b.paintPatches).length);
  if(d.pinnedVisualLayer?.visible===false){assert.equal(get('candidate').all('data-tree-review').length,0);assert.equal(get('candidate').all('data-proposed-segment').length,0);}
  else{assert.equal(get('candidate').all('data-proposed-segment').length,3);const s=get('candidate').all('data-proposed-segment')[0];s.emit('click');assert.ok(get('details').textContent.includes('1m纯视觉带'));}
  if(d.pavingColor)assert.ok(get('candidate').all('data-paving').every(n=>n.getAttribute('fill')===d.pavingColor));
  assert.equal(get('source').all('data-paving').length,0);
  assert.equal(get('candidate').all('data-seam').length,12);
  const door=get('candidate').all('data-door')[0];
  door.emit('keydown',{key:'Enter'});
  assert.ok(get('details').textContent.includes(door.getAttribute('data-door')));
  for(const [id,attr] of [['doors','data-door'],['paint','data-paving'],['seams','data-seam'],['trees','data-tree-review'],['segments','data-proposed-segment']]){
   get(id).checked=false;get(id).emit('change');assert.equal(get('candidate').all(attr).length,0);
  }
  get('reset').emit('click');assert.equal(get('candidate').all('data-seam').length,12);
  assert.equal(get('sections').children.length,54);
 }
});
