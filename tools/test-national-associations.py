"""Real purchase, club membership, and a two-player gathering on the city pavement."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/groups'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    a=browser.new_page(viewport={'width':1240,'height':820})
    b=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    errors=[]
    def tap(p,selector):
        selector.tap() if p==b else selector.click()
    def select(p,label):
        tap(p,p.locator('#society').get_by_text(label,exact=True).first)
    def close(p):
        tap(p,p.locator('#society form button').first)
    def open_panel(p):
        tap(p,p.locator('#civic'))
        select(p,'结社')
    def fill(p,key,text):
        p.locator('#society').get_by_label(key,exact=True).fill(text)
    def command(p,text):
        with p.expect_response(lambda r:r.request.method=='POST' and '"association"' in (r.request.post_data or '')) as result:
            select(p,text)
        res=result.value
        assert res.ok,(text,res.text()[:180])
        data=res.json()
        p.wait_for_timeout(520)
        print(text,data['me']['history'][0],data['account']['deposit'],flush=True)
        return data
    try:
        for p in (a,b):
            p.set_default_timeout(30000)
            p.on('pageerror',lambda error:errors.append(str(error)))
            p.goto(os.environ['CITY_URL']+'/open-world')
        a.wait_for_timeout(2000)
        open_panel(a)
        fill(a,'社团名称','银杏读书会')
        command(a,'成立社团')
        select(a,'法人业务')
        fill(a,'法人名称','银杏路出版社')
        assert command(a,'登记法人')['account']['deposit']==1880
        fill(a,'项目名称或书名','街角的第一个夏天')
        fill(a,'项目内容或短篇正文','晚班车驶过银杏路，卖苹果的阿姨正在收摊。')
        command(a,'出版新书')
        a.screenshot(path=out/'press.png')
        open_panel(b)
        select(b,'法人业务')
        assert command(b,'购买图书 · 12 元')['account']['deposit']==1988
        select(b,'我的书架')
        b.get_by_text('晚班车驶过',exact=False).first.wait_for()
        b.screenshot(path=out/'library.png')
        select(b,'社团名录')
        command(b,'加入社团')
        for p in (a,b):
            select(p,'街头活动')
            select(p,'去集合点')
        for p in (a,b):
            p.wait_for_selector('#game[data-near="district-0-0"]',timeout=150000)
        a.wait_for_timeout(1800)
        open_panel(a)
        select(a,'街头活动')
        a.locator('#society').get_by_label('发起身份').select_option(label='银杏路出版社')
        fill(a,'活动诉求','延长图书馆开放时间')
        event=command(a,'发起示威')['associations']['events'][0]
        assert event['host']=='银杏路出版社'
        a.wait_for_selector('#game[data-assembly="'+str(event['id'])+'"]')
        a.screenshot(path=out/'assembly.png')
        open_panel(b)
        select(b,'街头活动')
        joined=command(b,'加入队伍')['associations']['events'][0]
        assert joined['registered']==event['registered']+1
        assert joined['count']>=event['count']+1 and joined['joined']
        print('Expected turnout',event['turnout'],'present',joined['count'],flush=True)
        b.wait_for_function('n=>+game.dataset.turnout===n',arg=event['turnout'])
        metrics=b.evaluate('''() => new Promise(resolve=>{
            const start=performance.now(),frames=new Set();
            function measure(t){
                frames.add(game.dataset.railPhase);
                if(t-start<5000)requestAnimationFrame(measure);
                else resolve({fps:1000*frames.size/(t-start),people:+game.dataset.people,turnout:+game.dataset.turnout});
            }requestAnimationFrame(measure)
        })''')
        assert metrics['people']>40 and metrics['turnout']>1000
        print('Mobile',metrics,flush=True)
        b.screenshot(path=out/'join.png')
        b.keyboard.press('e')
        command(b,'离开队伍')
        a.keyboard.press('e')
        command(a,'结束活动')
        open_panel(a)
        select(a,'街头活动')
        fill(a,'活动诉求','多开夜班车')
        march=command(a,'发起游行')['associations']['events'][0]
        a.wait_for_selector('#game[data-assembly="'+str(march['id'])+'"]')
        a.screenshot(path=out/'march-start.png')
        a.keyboard.press('e')
        select(a,'随队步行')
        a.wait_for_selector('#game[data-marching="'+str(march['id'])+'"]')
        initial=int(a.get_attribute('#game','data-x'))
        a.wait_for_function('x=>Math.abs(+game.dataset.x-x)>210',arg=initial)
        assert a.get_attribute('#game','data-marching')==str(march['id'])
        a.screenshot(path=out/'march.png')
        a.keyboard.down('ArrowLeft')
        a.wait_for_selector('#game[data-marching="0"]')
        a.keyboard.up('ArrowLeft')
        assert not errors,errors[:3]
        if os.getenv('ENDURANCE'):
            a.wait_for_selector('#game[data-assembly=""]',timeout=138000)
            assert not errors,errors[:3]
            print('Dispersed',flush=True)
    except Exception:
        for i,p in enumerate((a,b)):
            print(errors[:2],p.locator('#society').inner_text()[:190] if p.locator('#society').is_visible() else p.inner_text('#status'))
            p.screenshot(path=out/f'error-{i}.png')
        raise
    finally:browser.close()
