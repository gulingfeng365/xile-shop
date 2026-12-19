import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const m=JSON.parse(await readFile(new URL('./r137-vital-absolute-read-preflight.json',import.meta.url),'utf8'));
const digest=b=>createHash('sha256').update(b).digest('hex');

function readoutProof(code,markup,variant){
 const must=(b,message)=>{if(!b)throw Error(message)};
 const out=[];
 const mod=new Function(code.replace(/^export /gm,'')+'\nreturn bindSceneCondition;')();
 must(/aria-label="生命值"/.test(markup)&&/aria-label="护盾值/.test(markup),'existing meter names absent');
 must((markup.match(/aria-hidden="true" data-vital-value/g)||[]).length===3,'original visual value semantics changed');
 const row=key=>{const label={hidden:true},count={textContent:''},attr=new Map(),ops=[];
  label.querySelector=()=>count;
  return {parentElement:label,dataset:{vital:key},max:100,value:0,count,ops,
   getAttribute:n=>attr.get(n)??null,setAttribute(n,v){if(n!=='aria-valuetext')throw Error('unrelated attribute set');ops.push(['set',v]);attr.set(n,v);},
   removeAttribute(n){if(n!=='aria-valuetext')throw Error('unrelated attribute removed');ops.push(['remove']);attr.delete(n);}
  };
 };
 const health=row('health'),shield=row('shield'),protection=row('protection'),rows=[health,shield,protection],injury={textContent:'',hidden:true};
 const panel={hidden:true,querySelectorAll:()=>rows,querySelector:()=>injury},render=mod(panel);
 const pull=()=>rows.map(m=>m.getAttribute('aria-valuetext'));
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const verified={health:{value:50,max:100},shield:{value:13,max:26},protection:{value:20,max:40}};
 render(verified);
 const two=pull(),manual=['当前 50，满值 100','当前 13，满值 26',null];
 out.push({check:'Distinct absolute accessibility text for equal 50% values',passed:same(two,manual),actual:two});
 out.push({check:'Existing native and visual values untouched',passed:same(rows.map(m=>[m.value,m.max,m.count.textContent]),[[50,100,'50/100'],[13,26,'13/26'],[20,40,'20/40']])});
 const calls=rows.map(m=>m.ops.length);render(structured(verified));
 out.push({check:'An equal fresh data sample does not publish another accessibility text change',passed:same(calls,rows.map(m=>m.ops.length))});
 render({health:{value:75,max:100},shield:{value:0,max:26}});
 out.push({check:'Known zero exposes absolute accessibility text with the original valid maximum',passed:shield.getAttribute('aria-valuetext')==='当前 0，满值 26'&&shield.value===0});
 render({health:{value:76,max:100},shield:{value:27,max:26}});
 out.push({check:'Unaccepted row removes old substitute text and keeps original hidden row',passed:shield.getAttribute('aria-valuetext')===null&&shield.parentElement.hidden&&shield.count.textContent===''});
 render(null);
 out.push({check:'No verified sample leaves neither stale text nor an extra visible meter',passed:panel.hidden&&same(pull(),[null,null,null])&&rows.every(m=>m.parentElement.hidden)});
 must(protection.ops.length===0,'representation of protection changed');
 return out;
 function structured(x){return JSON.parse(JSON.stringify(x));}
}
const source=process.env.XILE_EXACT_R137_WORKER;
test('exact R137 Life/Shield native meter semantics and source reversal', {skip:!source},async()=>{
 const bytes=await readFile(source);assert.equal(digest(bytes),m.actualRuntime.base.original);
 const w=bytes.toString('utf8');
 const read=p=>{const re=new RegExp('["]'+p.replaceAll('.','\\.')+'["]\\s*:\\s*["]([A-Za-z0-9+/=]+)["]');const hit=w.match(re);assert.ok(hit,p);return gunzipSync(Buffer.from(hit[1],'base64')).toString('utf8');};
 const before=read('/city2d-scene-condition.js'),html=read('/open-world.html');
 const sub=html.match(/<section hidden id="world63Condition"[\s\S]*?<\/section>/)?.[0];assert.ok(sub);
 const revised={};
 for(const [i,b] of m.actualRuntime.exactHunks.entries()){
  const s=read(b.path),{hunk}=b;assert.equal(digest(s),b.sha,b.path);
  assert.equal(s.split(hunk.before).length,2);
  const after=s.replace(hunk.before,hunk.after);
  assert.equal(digest(after),m.actualRuntime.base.proof[i].candidate);
  assert.equal(after.replace(hunk.after,hunk.before),s);
  revised[b.path]=after;
 }
 assert.deepEqual(readoutProof(before,sub,'R137'),m.verified.cases.original);
 assert.deepEqual(readoutProof(revised['/city2d-scene-condition.js'],sub,'aria'),m.verified.cases.candidate);
});
