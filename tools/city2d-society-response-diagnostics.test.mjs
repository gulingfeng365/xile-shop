import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSocietyResponse} from '../site/city2d-society.js';
const response=(body,status=200,type='application/json')=>new Response(body,{status,headers:{'content-type':type}});
const warning='操作结果未确认，请先刷新记录核对，勿重复提交。';
test('successful and explicit server-denied JSON replies retain their original objects',async()=>{
 for(const [status,body] of [[200,{me:{uid:'fixture'},paused:false}],[403,{error:'请在本站的全国地图操作。'}],[409,{error:'已处理'}],[503,{error:'正式共享世界暂不可用。'}]]){
  assert.deepEqual(await readSocietyResponse(response(JSON.stringify(body),status),true),body)
 }
});
test('non-JSON write response exposes safe status, content class and redirect only',async()=>{
 const secret='private-fixture-value-DO-NOT-DISPLAY';
 for(const [status,type,expected] of [[200,'text/html','HTML'],[403,'text/plain','纯文本'],[502,'application/json','JSON'],[500,'x-private/'+secret,'其他类型']]){
  const r=response('<html>'+secret+'</html>',status,type);
  await assert.rejects(readSocietyResponse(r,true),e=>{
   assert.ok(e.message.includes('HTTP '+status));assert.ok(e.message.includes(expected));assert.ok(e.message.includes(warning));
   assert.doesNotMatch(e.message,/private-fixture-value|搭车游览/);return true
  })
 }
 const redirected={status:200,redirected:true,url:'https://private.invalid/'+secret,headers:new Headers({'content-type':'text/html'}),json:async()=>{throw new SyntaxError(secret)}};
 await assert.rejects(readSocietyResponse(redirected,true),e=>/发生跳转/.test(e.message)&&!e.message.includes(secret))
});
test('malformed JSON, empty bodies and scalar JSON fail closed without claiming a denied mutation',async()=>{
 for(const body of ['{"partial":','null','[]','"private"','']){
  await assert.rejects(readSocietyResponse(response(body),true),e=>e.message.includes(warning)&&!e.message.includes('private'))
 }
 await assert.rejects(readSocietyResponse(response('<html/>',200,'text/html'),false),e=>e.message.includes('未确认新的角色状态')&&!e.message.includes(warning))
});
test('source retains original exact map fetch, stable pending ID and auth rejection before parse',()=>{
 const js=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
 const section=js.slice(js.indexOf(' async function sync(command)'),js.indexOf(' async function sync(command)')+13500);
 assert.match(section,/if\(command&&!heartbeat&&payload!==pending\?\.key\)pending=\{key:payload,body:requestBody\(\)\}/);
 assert.match(section,/body:heartbeat\?requestBody\(\):pending\.body/);
 assert.ok(section.indexOf('if(res.status===401)')<section.indexOf('const result=await readSocietyResponse'));
 assert.ok(section.indexOf('const result=await readSocietyResponse')<section.indexOf('if(command&&!heartbeat&&res.status<500)pending=null'));
 const caught=section.slice(section.indexOf('  }catch(e){'),section.indexOf('  }finally{'));
 assert.match(caught,/!responseDecoded/);assert.match(caught,/pendingCommandWarning/);
 assert.doesNotMatch(caught,/pending=null|fetch\(|crypto\.randomUUID/);
});
