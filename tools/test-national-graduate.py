"""Real-time graduation: attend a campus on successive shared days.
Use a fresh in-memory national preview. No clock adjustments or state injection.
"""
from pathlib import Path
import os,time
from playwright.sync_api import sync_playwright
out=Path(os.getenv('LIFE_DIR','/tmp/degree'))
out.mkdir(exist_ok=True,parents=True)
start=time.monotonic()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=b.new_page(viewport={'width':1250,'height':820})
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ['CITY_URL']+'/open-world')
    page.wait_for_timeout(2400)
    dialog=page.locator('#society')
    def choose(label,n=0):
        dialog.get_by_text(label,exact=True).nth(n).click()
    def see(text):
        dialog.get_by_text(text,exact=False).first.wait_for()
    def profile():
        r=page.request.get(os.environ['CITY_URL']+'/api/world/society?crew=0')
        assert r.ok,r.status
        result=r.json()
        return (result['now']+28800000)//86400000,result['me'].get('students',{}).get('self',{})
    def shot(tag):page.screenshot(path=out/(tag+'.png'))
    def move(key):
        page.click('#places [data-place='+key+']')
        page.wait_for_function("(k)=>game.dataset.near===k && game.dataset.route==='idle'",arg=key)
        page.click('#action')
        page.wait_for_timeout(1300)
    def following(day):
        print('Waiting for next shared day',day+1,flush=True)
        while profile()[0]<=day:
            page.wait_for_timeout(60000)
            assert not errors,errors[:2]
    try:
        page.click('#civic')
        choose('学业')
        choose('登记入学',2)
        see('前往学校')
        answers=['180','5','25%','1/4','随机分组','保留并解释']
        targets=['报考初中','报考高中','报考大学','报考硕士','报考博士','博士答辩']
        for stage in range(6):
            choose('前往学校')
            page.wait_for_selector('#game[data-near^=road-]',timeout=90000)
            page.click('#action')
            page.wait_for_selector('#game[data-floor="1"]')
            page.wait_for_timeout(1600)
            move('service')
            choose('在家复习')
            see('复习完成')
            choose('到校上课')
            see('上课完成')
            day,record=profile()
            print('Lesson',round(time.monotonic()-start),day,record,flush=True)
            if stage==2:
                choose('选修公共管理')
                see('已选修公共管理')
                page.click('#society form button')
                move('stairs')
                move('service')
                choose('参加二楼实训')
                choose('分类并保留分歧')
                see('实训通过')
                choose('先毕业，暂不升学')
                choose('25%')
                see('原毕业证继续有效')
                shot('diploma')
                choose('招聘')
                dialog.locator('section > select').last.select_option('0')
                see('须答对 1 / 4 题')
                shot('job-credit')
                choose('学业')
            if stage==5 and record['mastery']<75:
                following(day)
                choose('到校上课')
                page.wait_for_timeout(2200)
                assert profile()[1]['mastery']>=75
            choose(targets[stage],1 if stage<2 else 0)
            choose(answers[stage])
            see('博士答辩通过' if stage==5 else '录取至')
            day,record=profile()
            assert len(record['diplomas'])==stage+1
            print('Passed',day,record['comment'],flush=True)
            shot('stage-'+str(stage))
            if stage==5:break
            page.click('#society form button')
            if stage==2:move('exit')
            move('exit')
            page.wait_for_function("!game.dataset.floor")
            following(day)
            page.click('#civic')
            choose('学业')
        assert record['finished'] and not errors
    except Exception:
        print(errors[:2],page.inner_text('#status'),page.inner_text('#society footer'),flush=True)
        shot('error')
        raise
    finally:b.close()
