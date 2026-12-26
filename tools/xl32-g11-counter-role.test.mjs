// With G11_PRIOR, G11_CANDIDATE and both expected hashes, exercise every
// counter in the exact compiled candidates. No real stores or people.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {describeRole,counterRolePatch} from './xl32-g11-counter-role.mjs';

const sha=body=>createHash('sha256').update(body).digest('hex');
const text="menu(f.name+' · '+name,host+'在岗 · '+item+' × '+(f.onShelf??4))";
const packed=JSON.stringify({'/city2d-everyday.js':gzipSync(text).toString('base64'),
  '/city2d-jobs.js':gzipSync('unchanged').toString('base64')});
const hashes={main:sha(packed),asset:sha(text)};

test('single reversible text edit, never a worker or roster edit',()=>{
  const {body,report}=counterRolePatch(packed,hashes);
  assert.equal(report.unchanged,1);
  assert.equal(report.restored,hashes.main);
  const label=gunzipSync(Buffer.from(JSON.parse(body)['/city2d-everyday.js'],'base64')).toString();
  assert.match(label,/柜台岗位 · '\+host\+' · 出勤未核实 · '\+item/);
  assert.doesNotMatch(label,/在岗/);
  assert.throws(()=>describeRole(label));
  assert.throws(()=>describeRole(text+text));
  assert.throws(()=>counterRolePatch(packed+packed,{...hashes,main:sha(packed+packed)}));
  for(const key of ['main','asset'])assert.throws(()=>counterRolePatch(packed,{...hashes,[key]:'drift'}));
});
const {G11_PRIOR,G11_CANDIDATE,G11_MAIN,G11_ASSET}=process.env;

async function readMenus(browser,source,width){
  const assets=new Map([...source.matchAll(/"(\/[\w.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"/g)]
    .map(([,path,value])=>[path,gunzipSync(Buffer.from(value,'base64'))]));
  const origin='https://counter.invalid';
  const page=await browser.newPage({viewport:{width,height:844},hasTouch:width<500,serviceWorkers:'block'});
  const errors=[];
  try{
    await page.route('**/*',route=>{
      const {origin:host,pathname:path}=new URL(route.request().url());
      if(host!==origin||route.request().method()!=='GET'){
        errors.push('unexpected request');
        return route.abort();
      }
      if(path==='/')return route.fulfill({contentType:'text/html',body:
        '<!doctype html><meta charset="utf-8"><dialog><h2 id="title"></h2><p id="body"></p>'+
        '<button id="visit"></button><div id="rides"></div></dialog>'});
      if(!assets.has(path)){errors.push(path);return route.abort()}
      return route.fulfill({contentType:'text/javascript',body:assets.get(path)});
    });
    page.on('pageerror',err=>errors.push(err.message));
    await page.goto(origin);
    const result=await page.evaluate(async()=>{
      const {everyday}=await import('/city2d-everyday.js');
      const {counters}=await import('/city2d-jobs.js');
      const modal=document.querySelector('dialog');
      const menus=[];
      let writes=0;
      for(const [sector,[name,item,host]] of counters.entries()){
        const variants=[{}, {open:false,onShelf:0}, {onShelf:2,staff:3},
          {sealed:true,onShelf:1}, {onShelf:3}, {onShelf:4}];
        for(const [i,variant] of variants.entries()){
          const f={sector,name:'合成场所',...variant},firm=sector;
          const data={tick:4,firms:{[firm]:f},me:i===0?{}:{counterTrust:-2,
            ...(i===4?{carried:{firm,missing:true,ticket:3}}:{})}};
          const panel=everyday({location:()=>({firm}),state:()=>data,
            stop(){},clearInput(){},modal,button(label,fn){
              const button=document.createElement('button');
              button.textContent=label;button.onclick=fn;
              return button;
            },post(){writes++},publicCabinetTools:true});
          const before=JSON.stringify(data);
          panel.counter(i===5,()=>{});
          if(!modal.open||before!==JSON.stringify(data))throw Error('menu changed the world');
          menus.push({host,name,item,count:f.onShelf??4,trust:data.me.counterTrust??0,
            title:document.getElementById('title').textContent,
            text:document.getElementById('body').textContent,
            actions:Array.from(document.querySelectorAll('#rides button'),b=>[b.textContent,b.disabled])});
          modal.close();
        }
      }
      return {menus,writes};
    });
    assert.deepEqual(errors,[]);
    assert.equal(result.writes,0);
    assert.equal(result.menus.length,72);
    return result.menus;
  }finally{await page.close()}
}

test('compiled ordinary counter · 12 roles, zero/default stock, carried, restricted and mobile',
  {skip:![G11_PRIOR,G11_CANDIDATE,G11_MAIN,G11_ASSET].some(Boolean)},async()=>{
    const source=readFileSync(G11_PRIOR,'utf8');
    const {body}=counterRolePatch(source,{main:G11_MAIN,asset:G11_ASSET});
    assert.ok(body===readFileSync(G11_CANDIDATE,'utf8'),'artefact mismatch');
    const {chromium}=await import('playwright');
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
    try{
      for(const width of [390,1280]){
        const before=await readMenus(browser,source,width);
        const after=await readMenus(browser,body,width);
        for(const [i,row] of before.entries()){
          const {host,name,item,count,trust,text}=row;
          assert.equal(row.title,'合成场所 · '+name);
          assert.ok(text.startsWith(host+'在岗 · '+item+' × '+count+' · 信任变化 '+trust));
          assert.ok(row.actions.length>=2);
          assert.deepEqual(after[i],{...row,text:text.replace(host+'在岗','柜台岗位 · '+host+' · 出勤未核实')});
        }
      }
    }finally{await browser.close()}
  });
