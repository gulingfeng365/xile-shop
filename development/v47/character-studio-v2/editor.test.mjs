import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {defaultLook,styles} from './model.mjs';
class Element {
 constructor(){this.children=[];this.handlers={};this.attributes={};this.nextElementSibling={};}
 append(...children){this.children.push(...children);}
 setAttribute(name,value){this.attributes[name]=value;}
 addEventListener(name,fn){this.handlers[name]=fn;}
 fire(name){return this.handlers[name]({preventDefault(){}});}
}
test('Both model controls preserve draft and saved features',async()=>{
 const elements=new Map(),get=id=>elements.get(id)||elements.set(id,new Element()).get(id);
 const saved=defaultLook();saved.morph.jaw=5;
 const previous={};for(const key of ['document','requestAnimationFrame','fetch'])previous[key]=globalThis[key];
 const stages={};const requests=[];
 globalThis.document={getElementById:id=>get(id),createElement:()=>new Element()};
 globalThis.requestAnimationFrame=fn=>(queueMicrotask(fn),1);
 globalThis.fetch=async(_,opts)=>{requests.push(opts);return new Response(JSON.stringify(opts.method==='PUT'?{...JSON.parse(opts.body),revision:5}:{look:saved,revision:4}),{status:200});};
 const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
 const source=readFileSync(new URL('./editor.mjs',import.meta.url),'utf8')
    .replace("'./model.mjs'",JSON.stringify(new URL('./model.mjs',import.meta.url).href))
    .replace("'./render.mjs'",JSON.stringify(data("export function fallback(){return {dimension:'2d',render(){},dispose(){}}}; export async function mount3d(){throw Error('No WebGL in DOM fixture')}")));
 try {
  await import(data(source));
  await new Promise(resolve=>setImmediate(resolve));
  const set=(el,t,v)=>{el.value=v;el.fire(t);};
  const [model,hair,hairTint]=get('studio-styles').children.map(label=>label.children[1]);
  const [jaw]=get('studio-morphs').children.flatMap(d=>d.children).map(x=>x.children[1]).filter(x=>x?.id==='studio-morph-jaw');
  const bodies=Object.fromEntries(Object.keys(styles.body).map((k,i)=>[k,get('studio-presets').children[i]]));
  assert.equal(Number(jaw.value),5);
  assert.equal(get('studio-save').disabled,true);
  set(jaw,'input',12);set(hair,'change','ponytail');const tint=Object.keys(styles.hairTint).at(-1);set(hairTint,'change',tint);
  for(const body of ['woman','man','balanced']){
   bodies[body].fire('click');
   assert.equal(model.value,body);
   assert.equal(bodies[body].attributes['aria-pressed'],'true');
   assert.equal(Number(jaw.value),12);assert.equal(hair.value,'ponytail');assert.equal(hairTint.value,tint);
  }
  set(model,'change','woman');assert.equal(bodies.woman.attributes['aria-pressed'],'true');
  await get('studio-form').fire('submit');
  const submitted=JSON.parse(requests.at(-1).body);
  assert.equal(submitted.look.morph.jaw,12);assert.equal(submitted.look.style.hair,'ponytail');
  assert.equal(submitted.look.style.hairTint,tint);assert.equal(submitted.look.style.body,'woman');assert.equal(submitted.revision,4);
  assert.equal(get('studio-save').disabled,true);
  bodies.woman.fire('click');assert.equal(get('studio-save').disabled,true);
 }finally{for(const key in previous)if(previous[key]===undefined)delete globalThis[key];else globalThis[key]=previous[key];}
});
