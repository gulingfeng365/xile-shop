from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import json,argparse
parser=argparse.ArgumentParser(description='Isolated signed-off owner interface visual regression; no live requests')
parser.add_argument('--before',required=True,type=Path);parser.add_argument('--after',required=True,type=Path)
parser.add_argument('--chromium',required=True);args=parser.parse_args()
modules={'before':args.before,'after':args.after}
HTML="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="routes"></div><script type="module">
import {installFormalEncounterUI} from '/ui.js';let role='isolated-owner';
window.ui=installFormalEncounterUI({host:document.querySelector('#routes'),scope:()=>role,authenticatedReadContext:()=>true,canEnter:()=>true,paint(c,v){
const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);window.lastPaint=v;
if(v){x.fillStyle='#2167b0';x.fillRect(c.width/2-5,c.height/2-5,10,10);if(v.npc){x.fillStyle='#b45e27';x.fillRect(c.width/2+(v.npc.x-v.x)*.75-5,c.height/2+(v.npc.y-v.y)*.75-5,10,10)}}}
});window.changeActor=()=>{role='isolated-B';window.ui.refresh()};window.ui.refresh();</script>"""
pose={'seq':2,'position':[100,100],'worldVersion':5,'worldMs':1805046630409,'topologyHash':'a'*64,'lastRequest':'isolated-own-receipt'}
person=lambda n,x,y:{'ordinal':n,'position':[x,y],'source':'formal-motion-owner','formalPresence':True}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--disable-dev-shm-usage'])
 out=[]
 for name in ('before','after'):
  for viewport in ({'width':1280,'height':800},{'width':390,'height':844},{'width':412,'height':915}):
   c=b.new_context(viewport=viewport);page=c.new_page();count={'get':0,'post':0};mode={'rows':[person(42,125,100)],'denied':False,'candidates':[]}
   def serve(r):
    u=urlsplit(r.request.url).path
    if u=='/':return r.fulfill(content_type='text/html',body=HTML)
    if u=='/ui.js':return r.fulfill(content_type='text/javascript',body=modules[name].read_bytes())
    if u=='/api/world/world63/society/formal-encounter':
     if r.request.method=='POST':count['post']+=1;return r.fulfill(status=400,content_type='application/json',body='{}')
     count['get']+=1
     if mode.get('paused'):mode['route']=r;return
     if mode['denied']:return r.fulfill(status=403,content_type='application/json',body='{}')
     q={'ok':True,'scope':'approved-test-only-formal-motion','position':pose,'npcs':mode['rows'],'candidates':mode['candidates'],'writes':0}
     return r.fulfill(content_type='application/json',body=json.dumps(q))
    return r.abort()
   page.route('**/*',serve);page.goto('http://isolated.test/')
   entry=page.get_by_role('button',name='正式登记居民互动',exact=True);entry.wait_for(state='visible');entry.click()
   dlg=page.get_by_role('dialog');dlg.wait_for(state='visible')
   page.wait_for_function("document.querySelector('select option[value=\"42\"]')!==null")
   select=page.get_by_label('附近已登记居民');greet=page.get_by_role('button',name='打招呼',exact=True)
   def ink():
    return page.evaluate("""()=>{const c=document.querySelector('canvas'),data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<data.length;i+=4)if(data[i]===180&&data[i+1]===94&&data[i+2]===39&&data[i+3])count++;return count}""")
   shown=ink();assert (shown>0)==(name=='after'),(name,viewport,shown)
   assert select.input_value()=='' and greet.is_disabled()
   select.select_option('42');assert ink()>0 and not greet.is_disabled()
   select.select_option('');assert greet.is_disabled()
   refresh=page.get_by_role('button',name='核对当前场景',exact=True)
   mode['rows']=[{**person(43,125,100),'formalPresence':False,'source':'anonymous-sealed-model-visual-only'}];refresh.click();page.wait_for_function("document.querySelector('select option[value=\"43\"]')!==null")
   assert ink()==0
   mode['rows']=[person(44,125,100),person(45,130,100)];refresh.click();page.wait_for_function("document.querySelector('select option[value=\"44\"]')!==null");assert ink()==0
   mode['rows']=[person(46,10000,100)];refresh.click();page.wait_for_function("document.querySelector('select option[value=\"46\"]')!==null");assert ink()==0
   mode['rows']=[person(47,125,100)];refresh.click();page.wait_for_function("document.querySelector('select option[value=\"47\"]')!==null")
   assert (ink()>0)==(name=='after')
   mode.update({'paused':True});page.evaluate('window.changeActor()');page.wait_for_timeout(100)
   assert 'route' in mode;unverified=ink();was_open=dlg.is_visible();assert unverified==0,(name,viewport,unverified)
   if name=='after':assert page.evaluate('window.lastPaint===null')
   mode['route'].fulfill(status=403,content_type='application/json',body='{}');entry.wait_for(state='hidden');assert ink()==0
   print('profile-switch',name,'pendingDialogVisible',was_open,'pendingOtherScopePixels',unverified,'afterDenialPixels',ink(),'POST',count['post'],flush=True)
   assert count['post']==0
   out.append({'variant':name,'viewport':viewport,'unselected_pixels':shown,'confirmed_selection_preserved':True,'no_new_write':True,'get_count':count['get'],'anonymous_multiple_expired_denied_not_auto_drawn':True})
   c.close()
 print(b.version,json.dumps(out),flush=True);b.close()