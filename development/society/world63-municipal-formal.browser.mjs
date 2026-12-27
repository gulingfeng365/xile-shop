import {wards} from '../../site/city2d-atlas.js';
// Local browser candidate: actual UI DOM + real formal model action fixture.
// A test role selector exists ONLY on this localhost test server.
import {create,act} from './model.mjs';
import {municipalView} from './world63-municipal-formal.mjs';
import {createServer} from 'node:http';import {spawn} from 'node:child_process';import {readFileSync,mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import assert from 'node:assert/strict';
const now=10000000,city=1,scope='b'.repeat(64),room='district-1-0:1';
const s=create(now),fresh=id=>({cid:'fixture-formal-'+id,generation:1,energy:80,bag:{},firm:null,role:null,xp:{},work:null,suspended:false,review:[],history:[]});
s.people={resident:{...fresh('r'),homeRevision:1,homeTitle:{city,unit:wards.findIndex(x=>x.city===city),serial:1,paid:120}},clerk:{...fresh('c'),firm:12,role:1,work:{done:false,offSite:false,last:now,elapsed:100}},outsider:fresh('o')};s.firms[12].staff=['clerk'];
const html=`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><main id="root"></main><pre id="result">RUNNING</pre><script type="module">
import {municipalPanel} from '/panel.js';
const root=document.querySelector('main'),result=document.querySelector('#result'),scope='${scope}',city=1;let role='resident',steps=[];
const get=async()=>await(await fetch('/snapshot?role='+role)).json();
const render=async()=>{const data=await get();root.replaceChildren();municipalPanel({data,city,scope,card:(a,b)=>{const n=document.createElement('section');root.append(n);const h=document.createElement('h2');h.textContent=a;n.append(h);const p=document.createElement('p');p.textContent=b;n.append(p);return n},el:(r,t,v='')=>{const n=document.createElement(t);n.textContent=v;r.append(n);return n},button:(r,t,fn,disabled=false)=>{const n=document.createElement('button');n.textContent=t;n.disabled=disabled;n.onclick=fn;r.append(n);return n},sync:async q=>{const r=await fetch('/act?role='+role,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error(await r.text());await render()},visit:()=>{},current:()=>true});};
const click=async t=>{const b=[...root.querySelectorAll('button')].find(n=>n.textContent===t);if(!b||b.disabled)throw Error('missing enabled '+t);await b.onclick()};
try{await render();await click('提交居住登记材料');if(!root.innerText.includes('待实际人员审核'))throw Error('submit missing');steps.push('resident-submitted');
role='clerk';await render();await click('核验当前材料并生成回执');if(root.innerText.includes('#1'))throw Error('pending not removed');steps.push('clerk-reviewed');
role='resident';await render();if(!root.innerText.includes('材料已受理')||!root.innerText.includes('已核实本城产权记录'))throw Error('receipt missing');steps.push('resident-receipt');
role='outsider';await render();if(root.innerText.includes('#1')||root.innerText.includes('生成回执'))throw Error('private case exposed');steps.push('outsider-private');
result.textContent='PASS:'+steps.join(',');
}catch(e){result.textContent='FAIL:'+e.message}
</script>`;
const server=createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');const role=url.searchParams.get('role');
 if(url.pathname==='/'){res.setHeader('Content-Type','text/html;charset=utf-8');return res.end(html)}
 if(url.pathname==='/panel.js'){res.setHeader('Content-Type','text/javascript;charset=utf-8');return res.end(readFileSync(new URL('../../site/city2d-municipal-panel.js',import.meta.url)))}
 if(!Object.hasOwn(s.people,role??'')){res.statusCode=404;return res.end()}
 if(url.pathname==='/snapshot'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({municipal:municipalView(s,role,[city]),paused:false}))}
 if(url.pathname==='/act'&&req.method==='POST'){try{let body='';for await(const chunk of req)body+=chunk;const command=JSON.parse(body);const spot=role==='clerk'?{room,x:107,y:244}:{room,x:420,y:250};assert.equal(command.scope,scope);const delta=act(s,role,command,null,spot,[],null,null,null,true);assert.equal(delta,0);return res.end('ok')}catch(e){res.statusCode=409;return res.end(e.message)}}
 res.statusCode=404;res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const dir=mkdtempSync(join(tmpdir(),'municipal-browser-'));try{
 const args=['--headless','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--user-data-dir='+dir,'--virtual-time-budget=10000','--dump-dom','--window-size=390,844','http://127.0.0.1:'+server.address().port];
 const c=spawn(process.env.CHROMIUM||'chromium',args,{stdio:['ignore','pipe','pipe']});let out='',err='';c.stdout.on('data',x=>out+=x);c.stderr.on('data',x=>err+=x);const timer=setTimeout(()=>c.kill('SIGKILL'),25000);const code=await new Promise(r=>c.on('close',r));clearTimeout(timer);assert.equal(code,0,err.slice(0,1000));assert.match(out,/<pre id="result">PASS:resident-submitted,clerk-reviewed,resident-receipt,outsider-private<\/pre>/);assert.equal(s.people.resident.municipalCases[0].status,'accepted-for-review');console.log('Chromium 390x844: actual candidate resident→clerk→receipt→outsider privacy passed; no official data or deployment.');
}finally{server.close();rmSync(dir,{recursive:true,force:true})}
