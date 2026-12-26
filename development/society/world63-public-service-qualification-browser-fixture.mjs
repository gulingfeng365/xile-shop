// Local synthetic actor-controller browser verification only. No official
// browser route or credential. A qualified game NPC cannot be impersonated.
import {createServer} from 'node:http';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';
import {readPublicServiceExam,issuePublicServiceQualification,publicServiceApplicantAuthority as Q} from './world63-public-service-qualification-owner.mjs';
export async function exerciseQualificationRefusalBrowser(env,q,t){
 const calls=[],session='isolated-fixture-controller';
 const server=createServer(async(req,res)=>{const respond=(code,type,body)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)};try{
  if(req.url==='/fixture-login'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'fixtureController='+session+'; HttpOnly; SameSite=Lax; Path=/'});res.end('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><main><h1>隔离岗位申请测试</h1><p id="paper"></p><button id="decline">不申请</button><output id="result"></output></main><script>fetch("/paper").then(r=>r.json()).then(x=>paper.textContent=x.questions.length+" 道考试题（不公开答案）");decline.onclick=()=>fetch("/choice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({choice:"decline",choiceReceipt:"fixture-browser-decline",answers:[]})}).then(r=>r.json()).then(x=>result.textContent=x.ok&&!x.requested?"已记录拒绝，未授权任用或发薪":"失败")</script>');return;}
  if(!req.headers.cookie?.includes('fixtureController='+session)){respond(401,'text/plain','unauthorized');return;}
  if(req.url==='/paper'&&req.method==='GET'){const v=await readPublicServiceExam(q,Q);respond(200,'application/json',JSON.stringify(v));return;}
  if(req.url==='/choice'&&req.method==='POST'&&req.headers.origin==='http://127.0.0.1:'+server.address().port){let body='';for await(const chunk of req){body+=chunk;if(body.length>2048){respond(413,'text/plain','too large');return;}}const v=await issuePublicServiceQualification(env,q,JSON.parse(body),Q);calls.push({ok:v.ok,replayed:v.replayed??false,requested:v.requested});respond(v.ok?200:409,'application/json',JSON.stringify(v));return;}
  respond(404,'text/plain','not found');
 }catch{respond(500,'text/plain','error')}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
 const py=`from playwright.sync_api import sync_playwright, expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,touch in [(1280,False),(320,True)]:
  c=b.new_context(viewport={'width':width,'height':800},has_touch=touch,is_mobile=touch)
  page=c.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(os.environ['PUBLIC_QUALIFICATION_URL']+'/fixture-login')
  expect(page.get_by_text('4 道考试题（不公开答案）')).to_be_visible()
  btn=page.get_by_role('button',name='不申请');btn.tap() if touch else btn.click()
  expect(page.get_by_text('已记录拒绝，未授权任用或发薪')).to_be_visible(timeout=20000)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  print(width,'synthetic actor controller refusal and no overflow')
  c.close()
 b.close()`;
 let out='';const child=spawn('python',['-c',py],{env:{...process.env,PUBLIC_QUALIFICATION_URL:'http://127.0.0.1:'+server.address().port}});child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>out+=v);const code=await new Promise(resolve=>child.on('exit',resolve));assert.equal(code,0,out);
 assert.deepEqual(calls,[{ok:true,replayed:false,requested:false},{ok:true,replayed:true,requested:false}]);t.diagnostic(out);
}
