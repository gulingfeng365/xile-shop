"""Author and actual tutor opt in separately; a third account reads in the old activity card."""
from pathlib import Path
import os
from playwright.sync_api import expect,sync_playwright

base=os.environ['CITY_URL']
assert base.startswith('http://127.0.0.1:')
out=Path(os.getenv('LIFE_DIR','/tmp/xile-night-school-shots'))
out.mkdir(parents=True,exist_ok=True)
title,pen,body='雨夜候车亭','栖鹭','走过长街时，檐下还剩一盏没熄的灯。'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    author=b.new_page(viewport={'width':1240,'height':820})
    teacher=b.new_page(viewport={'width':1240,'height':820})
    reader=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    def enter(p):
        p.set_default_timeout(16000)
        p.goto(base+'/life',wait_until='domcontentloaded')
        p.get_by_role('link',name='走进银杏路').click()
    def press(p,node):
        (node.tap if p==reader else node.click)()
    def select(p,box,name):
        press(p,box.get_by_role('button',name=name,exact=True).first)
    def posts(p,body):
        r=p.request.post(base+'/api/world/society',data=body,headers={'origin':base,'content-type':'application/json'})
        assert r.ok,r.text()
        return r.json()
    def library(p):
        press(p,p.locator('#everyday'))
        box=p.locator('#rides')
        select(p,box,'场景行动');select(p,box,'创作与阅读')
        return box
    def community(p):
        press(p,p.locator('#civic'))
        box=p.locator('#society')
        select(p,box,'街坊')
        return box
    def fresh(p,open_panel):
        p.reload(wait_until='domcontentloaded')
        return open_panel(p)
    try:
        for p in [author,teacher,reader]:enter(p)
        created=posts(author,{'type':'organize','kind':'library','city':0,'request':'browser-night-school-organize'})
        project=next(x['id'] for x in created['projects'] if x['kind']=='library' and x['city']==0)
        posts(teacher,{'type':'apply','firm':5,'role':0,'request':'browser-night-school-hired'})
        posts(teacher,{'type':'tutor','project':project,'request':'browser-night-school-tutor'})
        draft=posts(author,{'type':'culture','op':'save','title':title,'pen':pen,'genre':'地方纪事','body':body,
            'request':'browser-night-school-draft'})['culture']['drafts'][0]
        posts(author,{'type':'culture','op':'publish','id':draft['id'],'revision':draft['revision'],'confirm':'in-world-original',
            'request':'browser-night-school-publish'})
        lib=fresh(author,library);select(author,lib,title+' · 第 1 版')
        expect(lib.get_by_label('指定夜校公开阅读活动')).to_have_value(str(project))
        select(author,lib,'授权这期夜校阅读此版')
        expect(lib.get_by_role('button',name=title+' · '+pen)).to_be_visible()
        label='自选读物 · 《'+title+'》 · '+pen
        unapproved=fresh(reader,community)
        expect(unapproved.get_by_text(label,exact=True)).to_have_count(0)
        options=fresh(teacher,community)
        select(teacher,options,'选入自选读物 · 《'+title+'》')
        expect(options.get_by_text(label,exact=True)).to_be_visible()
        chosen=fresh(reader,community)
        press(reader,chosen.get_by_text(label,exact=True))
        expect(chosen.get_by_text(body,exact=True)).to_be_visible()
        reader.screenshot(path=out/'touch-night-school-choice.png')
        select(author,lib,title+' · 第 1 版')
        select(author,lib,'撤回第 '+str(project)+' 期夜校阅读授权')
        cleared=fresh(reader,community)
        expect(cleared.get_by_text(label,exact=True)).to_have_count(0)
        assert reader.request.get(base+'/api/world/society').json()['culture']['shelf'][0]['body']==body
        print('real author offered; actual tutor chose; touch reader read on original card; revocation only removed night-school use')
    except Exception:
        for label,p in [('author',author),('teacher',teacher),('reader',reader)]:
            p.screenshot(path=out/(label+'-error.png'))
        raise
    finally:
        b.close()
